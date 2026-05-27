const { Worker } = require('bullmq');
const Redis = require('ioredis');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Campaign = require('./models/Campaign');
const Contact = require('./models/Contact');
const Device = require('./models/Device');
const Log = require('./models/Log');
const { getClient, initializeSession } = require('./services/whatsappService');
const { addMessageJob } = require('./services/queueService');

dotenv.config();

mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Worker connected to MongoDB'))
    .catch(err => console.error('Worker MongoDB Error', err));

const redisOptions = {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: process.env.REDIS_PORT || 6379,
    maxRetriesPerRequest: null,
    retryStrategy(times) {
        if (times > 3) {
            console.log('Redis is offline. Worker disabled.');
            return null;
        }
        return Math.min(times * 100, 3000);
    }
};

const connection = new Redis(redisOptions);
connection.on('error', () => { }); // Suppress console spam

// Process Campaign Queue
const campaignWorker = new Worker('campaignQueue', async job => {
    const { campaignId, userId } = job.data;
    console.log(`Processing campaign ${campaignId}`);

    const campaign = await Campaign.findById(campaignId).populate('templateId');
    if (!campaign || campaign.status !== 'QUEUED') return;

    campaign.status = 'RUNNING';
    await campaign.save();

    const contacts = await Contact.find({ _id: { $in: campaign.contacts } });
    if (contacts.length === 0) {
        campaign.status = 'COMPLETED';
        await campaign.save();
        return;
    }

    const templateContent = campaign.templateId.content;
    const devices = campaign.devices; // array of device ids

    let deviceIndex = 0;
    let accumulatedDelay = 0;

    for (let contact of contacts) {
        // Simple template replace
        let content = templateContent.replace(/\{\{name\}\}/g, contact.name);

        const assignedDevice = devices[deviceIndex % devices.length];

        const randomDelaySeconds = Math.floor(Math.random() * (campaign.maxDelay - campaign.minDelay + 1) + campaign.minDelay);
        accumulatedDelay += randomDelaySeconds * 1000;

        await addMessageJob({
            campaignId: campaign._id,
            userId,
            deviceId: assignedDevice,
            contactId: contact._id,
            phoneNumber: contact.phoneNumber,
            content
        }, accumulatedDelay);

        deviceIndex++;
    }

}, { connection });

// Process Message Queue
const messageWorker = new Worker('messageQueue', async job => {
    const { campaignId, userId, deviceId, contactId, phoneNumber, content } = job.data;

    try {
        const device = await Device.findById(deviceId);
        if (!device || device.status !== 'CONNECTED') {
            throw new Error('Device not connected');
        }

        let session = getClient(device.sessionId);
        if (device.status === 'CONNECTED' && !session) {
            console.log(`Session ${device.sessionId} not found in memory in worker but marked CONNECTED in DB. Re-initializing...`);
            initializeSession(device._id, device.sessionId).catch(err => console.error('Worker auto-reinit error:', err));
            session = getClient(device.sessionId);
        }

        // Wait up to 30 seconds if the session is still connecting
        if (session && (session.status === 'INITIALIZING' || session.status === 'CONNECTING')) {
            console.log(`Session ${device.sessionId} is still connecting in worker. Waiting for ready...`);
            for (let i = 0; i < 15; i++) {
                await new Promise(resolve => setTimeout(resolve, 2000));
                session = getClient(device.sessionId);
                if (!session || session.status === 'CONNECTED') {
                    break;
                }
            }
        }

        if (!session || !session.client || session.status !== 'CONNECTED') {
            throw new Error('WhatsApp session not ready');
        }

        // Sanitize phone number (remove +, spaces, etc.)
        let cleanPhone = phoneNumber.replace(/\D/g, '');
        if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone; // Default to India country code if missing

        const chatId = `${cleanPhone}@c.us`;

        // Check if number is actually registered on WhatsApp - Bypassed due to QueryExist bug in whatsapp-web.js
        // const isRegistered = await session.client.isRegisteredUser(chatId);
        // if (!isRegistered) {
        //     throw new Error(`Number ${cleanPhone} is not registered on WhatsApp`);
        // }

        await session.client.sendMessage(chatId, content);

        await Log.create({
            campaignId,
            userId,
            deviceId,
            contactId,
            phoneNumber,
            status: 'SENT'
        });

        await Campaign.findByIdAndUpdate(campaignId, { $inc: { sentCount: 1 } });
    } catch (error) {
        await Log.create({
            campaignId,
            userId,
            deviceId,
            contactId,
            phoneNumber,
            status: 'FAILED',
            error: error.message
        });
        await Campaign.findByIdAndUpdate(campaignId, { $inc: { failedCount: 1 } });
        throw error;
    }
}, { connection });

console.log('Workers started for campaignQueue & messageQueue');
