const Contact = require('../models/Contact');
const fs = require('fs');
const csv = require('csv-parser');

exports.createContact = async (req, res) => {
    try {
        const { name, phoneNumber, tags } = req.body;
        const contact = await Contact.create({
            userId: req.user.id,
            name,
            phoneNumber,
            tags
        });
        res.status(201).json({ success: true, contact });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ success: false, message: 'Contact already exists' });
        }
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.getContacts = async (req, res) => {
    try {
        const { search, tags, page = 1, limit = 50 } = req.query;
        let query = { userId: req.user.id };

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { phoneNumber: { $regex: search, $options: 'i' } }
            ];
        }

        if (tags) {
            const tagArray = typeof tags === 'string' ? tags.split(',') : tags;
            query.tags = { $in: tagArray };
        }

        const skip = (page - 1) * limit;

        const [contacts, total] = await Promise.all([
            Contact.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
            Contact.countDocuments(query)
        ]);

        res.json({ 
            success: true, 
            contacts, 
            pagination: { 
                total, 
                page: Number(page), 
                pages: Math.ceil(total / Number(limit)) 
            } 
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.uploadCsv = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

        const results = [];
        fs.createReadStream(req.file.path)
            .pipe(csv({ mapHeaders: ({ header }) => header.trim().replace(/^[\u200B\u200C\u200D\u200E\u200F\uFEFF]/,"") }))
            .on('data', (data) => {
                const keys = Object.keys(data);
                const phoneKey = keys.find(k => k.toLowerCase().includes('phone') || k.toLowerCase().includes('number'));
                const nameKey = keys.find(k => k.toLowerCase().includes('name'));
                const tagsKey = keys.find(k => k.toLowerCase().includes('tag'));
                
                const assignedTagsRaw = req.body.assignedTags; // Extracted from formData
                let extraTags = [];
                if (assignedTagsRaw) {
                    extraTags = typeof assignedTagsRaw === 'string' ? assignedTagsRaw.split(',') : assignedTagsRaw;
                }

                const phone = data[phoneKey] || data['phoneNumber'];
                if (phone) {
                    let cleanPhone = String(phone).replace(/\D/g, ''); 
                    if (cleanPhone) {
                        let finalTags = (data[tagsKey] || data.tags) ? String(data[tagsKey] || data.tags).split(',').map(t => t.trim()) : [];
                        
                        if (extraTags.length > 0) {
                            for (const t of extraTags) {
                                if (!finalTags.includes(t)) finalTags.push(t);
                            }
                        }
                        
                        results.push({
                            userId: req.user.id,
                            name: data[nameKey] || data.name || 'Unknown',
                            phoneNumber: cleanPhone,
                            tags: finalTags
                        });
                    }
                }
            })
            .on('end', async () => {
                try {
                    if (results.length === 0) throw new Error('No valid numbers were found inside the CSV. Please ensure column is named "phoneNumber"');
                    
                    let inserted = 0;
                    for (const r of results) {
                        try {
                           await Contact.create(r);
                           inserted++;
                        } catch(e) {
                           // Skip duplicate phone numbers
                        }
                    }
                    
                    if(fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
                    res.json({ success: true, message: `Uploaded! Added ${inserted} new contacts. (${results.length - inserted} duplicates skipped).` });
                } catch (err) {
                    if(fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
                    res.status(500).json({ success: false, message: err.message || 'Error inserting contacts' });
                }
            });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.updateContact = async (req, res) => {
    try {
        const { name, phoneNumber, tags } = req.body;
        const contact = await Contact.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.id },
            { name, phoneNumber, tags },
            { new: true }
        );
        if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
        res.json({ success: true, contact });
    } catch (error) {
        if (error.code === 11000) return res.status(400).json({ success: false, message: 'Phone number already exists' });
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.deleteContact = async (req, res) => {
    try {
        const contact = await Contact.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
        res.json({ success: true, message: 'Contact deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};
