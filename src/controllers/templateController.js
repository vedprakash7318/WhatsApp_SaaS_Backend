const Template = require('../models/Template');

exports.createTemplate = async (req, res) => {
    try {
        const { name, type, content, mediaUrl, mediaType, buttons } = req.body;
        const template = await Template.create({
            userId: req.user.id,
            name,
            type,
            content,
            mediaUrl,
            mediaType,
            buttons
        });
        res.status(201).json({ success: true, template });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.getTemplates = async (req, res) => {
    try {
        const templates = await Template.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json({ success: true, templates });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.deleteTemplate = async (req, res) => {
    try {
        await Template.findOneAndDelete({ _id: req.params.templateId, userId: req.user.id });
        res.json({ success: true, message: 'Template deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.uploadMedia = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'No media file provided' });
        // Return URL accessible from backend
        const relativeUrl = `/uploads/media/${req.file.filename}`;
        res.json({ success: true, mediaUrl: relativeUrl });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error uploading media' });
    }
};
