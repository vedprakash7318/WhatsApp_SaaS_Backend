const Campaign = require('../models/Campaign');
const Contact = require('../models/Contact');
const { addCampaignJob } = require('../services/queueService');

exports.createCampaign = async (req, res) => {
    try {
        const { name, templateId, devices, tags, minDelay, maxDelay } = req.body;
        
        let tagFilter = { userId: req.user.id };
        if (tags && tags.length > 0) {
            tagFilter.tags = { $in: tags };
        }
        
        const contacts = await Contact.find(tagFilter);
        const contactIds = contacts.map(c => c._id);

        const campaign = await Campaign.create({
            userId: req.user.id,
            name,
            templateId,
            devices,
            contacts: contactIds,
            status: 'DRAFT',
            totalContacts: contactIds.length,
            minDelay,
            maxDelay
        });

        res.status(201).json({ success: true, campaign });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.getCampaigns = async (req, res) => {
    try {
        const campaigns = await Campaign.find({ userId: req.user.id }).populate('templateId');
        res.json({ success: true, campaigns });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.startCampaign = async (req, res) => {
    try {
        const campaign = await Campaign.findOne({ _id: req.params.campaignId, userId: req.user.id }).populate('templateId');
        if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found' });

        if (campaign.status === 'RUNNING' || campaign.status === 'COMPLETED') {
            return res.status(400).json({ success: false, message: 'Campaign already running or completed' });
        }

        campaign.status = 'RUNNING';
        await campaign.save();

        res.json({ success: true, message: 'Campaign Execution Started!' });

        // IN-MEMORY WORKER BYPASS FOR LOCAL TESTING
        const { getClient, initializeSession } = require('../services/whatsappService');
        const Log = require('../models/Log');
        const Device = require('../models/Device');

        (async () => {
             try {
                const contacts = await Contact.find({ _id: { $in: campaign.contacts } });
                const templateContent = campaign.templateId.content;
                const devices = campaign.devices; 

                let deviceIndex = 0;
                for (let contact of contacts) {
                    let content = templateContent.replace(/\{\{name\}\}/g, contact.name);
                    const assignedDeviceId = devices[deviceIndex % devices.length];
                    
                    // Delay
                    const delaySecs = Math.floor(Math.random() * (campaign.maxDelay - campaign.minDelay + 1) + campaign.minDelay);
                    await new Promise(resolve => setTimeout(resolve, delaySecs * 1000));

                    try {
                        const device = await Device.findById(assignedDeviceId);
                        let session = getClient(device.sessionId);
                        
                        if (device && device.status === 'CONNECTED' && !session) {
                            console.log(`Session ${device.sessionId} not found in memory but marked CONNECTED in DB. Re-initializing...`);
                            initializeSession(device._id, device.sessionId).catch(err => console.error('Auto-reinit error:', err));
                            session = getClient(device.sessionId);
                        }

                        // Wait up to 30 seconds if the session is still connecting
                        if (session && (session.status === 'INITIALIZING' || session.status === 'CONNECTING')) {
                            console.log(`Session ${device.sessionId} is still connecting. Waiting for ready...`);
                            for (let i = 0; i < 15; i++) {
                                await new Promise(resolve => setTimeout(resolve, 2000));
                                session = getClient(device.sessionId);
                                if (!session || session.status === 'CONNECTED') {
                                    break;
                                }
                            }
                        }
                        
                        if (session && session.client && session.status === 'CONNECTED') {
                            let cleanPhone = contact.phoneNumber.replace(/\D/g, '');
                            if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone; 
                            const chatId = `${cleanPhone}@c.us`; 
                            
                            // Check if number is actually registered on WhatsApp - Bypassed due to QueryExist bug in whatsapp-web.js
                            // const isRegistered = await session.client.isRegisteredUser(chatId);
                            // if (!isRegistered) {
                            //     throw new Error(`Number ${cleanPhone} is not registered on WhatsApp`);
                            // }

                            const { MessageMedia, Buttons } = require('whatsapp-web.js');
                            const path = require('path');
                            
                            const templateObj = campaign.templateId;
                            
                            let finalPayload = content || '';
                            let options = {};
                            
                            // Load Media properly
                            let media = null;
                            if (templateObj.mediaUrl) {
                                const safeUrl = templateObj.mediaUrl.replace(/^\/+/, ''); 
                                const mediaPath = path.join(__dirname, '../../', safeUrl);
                                media = MessageMedia.fromFilePath(mediaPath);
                            }

                            if (templateObj.buttons && templateObj.buttons.length > 0) {
                                // Formatting buttons directly into the message body as a fallback
                                // Since WhatsApp no longer supports interactive buttons for standard accounts
                                const buttonText = '\n\n' + templateObj.buttons.map(b => {
                                    if (b.btnType === 'url') return `🌐 ${b.text}: ${b.value}`;
                                    if (b.btnType === 'call') return `📞 ${b.text}: ${b.value}`;
                                    return `▶ ${b.text}`;
                                }).join('\n');
                                
                                if(media) {
                                    options.caption = finalPayload + buttonText;
                                    finalPayload = media;
                                } else {
                                    finalPayload += buttonText;
                                }
                            } else {
                                if (media) {
                                    options.caption = finalPayload;
                                    finalPayload = media;
                                }
                            }
                            
                            try {
                                await session.client.sendMessage(chatId, finalPayload, options);
                                await Log.create({ campaignId: campaign._id, userId: req.user.id, deviceId: assignedDeviceId, contactId: contact._id, phoneNumber: contact.phoneNumber, status: 'SENT' });
                                await Campaign.findByIdAndUpdate(campaign._id, { $inc: { sentCount: 1 } });
                            } catch (sendErr) {
                                console.error(`[Campaign] Failed to send primary payload to ${chatId}. Error:`, sendErr);
                                // Fallback: try sending just the plain text content if media/options caused a crash like 't'
                                if (content && content.length > 0 && finalPayload !== content) {
                                    console.log(`[Campaign] Attempting text-only fallback to ${chatId}...`);
                                    try {
                                        await session.client.sendMessage(chatId, content);
                                        await Log.create({ campaignId: campaign._id, userId: req.user.id, deviceId: assignedDeviceId, contactId: contact._id, phoneNumber: contact.phoneNumber, status: 'SENT', error: 'Sent via text fallback' });
                                        await Campaign.findByIdAndUpdate(campaign._id, { $inc: { sentCount: 1 } });
                                    } catch (fallbackErr) {
                                        console.error(`[Campaign] Fallback also failed for ${chatId}:`, fallbackErr);
                                        throw fallbackErr; // Let the outer catch handle it
                                    }
                                } else {
                                    throw sendErr; // Rethrow if we already tried plain text or have no fallback
                                }
                            }
                        } else {
                            if (device && device.status === 'CONNECTED') {
                                throw new Error('System is still connecting to this WhatsApp device background. Wait 30s.');
                            } else {
                                throw new Error('Device Disconnected or requires re-linking.');
                            }
                        }
                    } catch (err) {
                        console.error(`[Campaign] Final error for ${contact.phoneNumber}:`, err);
                        await Log.create({ campaignId: campaign._id, userId: req.user.id, deviceId: assignedDeviceId, contactId: contact._id, phoneNumber: contact.phoneNumber, status: 'FAILED', error: err.message || err });
                        await Campaign.findByIdAndUpdate(campaign._id, { $inc: { failedCount: 1 } });
                    }
                    deviceIndex++;
                }
                await Campaign.findByIdAndUpdate(campaign._id, { status: 'COMPLETED' });
             } catch(err) {
                 await Campaign.findByIdAndUpdate(campaign._id, { status: 'FAILED' });
                 console.log('Campaign bypass error', err);
             }
        })();

    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

exports.getCampaignLogs = async (req, res) => {
    try {
        const Log = require('../models/Log');
        const logs = await Log.find({ campaignId: req.params.campaignId, userId: req.user.id })
            .select('-__v -updatedAt')
            .sort({ createdAt: -1 });
        res.json({ success: true, logs });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};
