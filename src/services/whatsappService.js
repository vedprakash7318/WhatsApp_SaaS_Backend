const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const Device = require('../models/Device');

// Map to store active clients in memory
const activeClients = new Map();

const initializeSession = async (deviceId, sessionId) => {
    try {
        console.log(`Initializing session for device: ${sessionId}`);
        const client = new Client({
            authStrategy: new LocalAuth({ clientId: sessionId }),
            puppeteer: {
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-extensions']
            }
        });

        client.on('qr', async (qr) => {
            console.log(`QR Code received for session ${sessionId}`);
            // Generate data URI
            const qrDataUrl = await qrcode.toDataURL(qr);
            activeClients.set(sessionId, { client, qr: qrDataUrl, status: 'QR_READY' });
            
            await Device.findByIdAndUpdate(deviceId, { status: 'CONNECTING' });
        });

        client.on('ready', async () => {
            console.log(`Client is ready for session: ${sessionId}`);
            const state = activeClients.get(sessionId) || {};
            activeClients.set(sessionId, { ...state, client, qr: null, status: 'CONNECTED' });
            
            await Device.findByIdAndUpdate(deviceId, { status: 'CONNECTED', phoneNumber: client.info.wid.user });
        });

        client.on('authenticated', () => {
            console.log(`Authenticated check for session: ${sessionId}`);
        });

        client.on('auth_failure', async msg => {
            console.error('AUTHENTICATION FAILURE', msg);
            await Device.findByIdAndUpdate(deviceId, { status: 'DISCONNECTED' });
        });

        client.on('disconnected', async (reason) => {
            console.log('Client was logged out', reason);
            activeClients.delete(sessionId);
            await Device.findByIdAndUpdate(deviceId, { status: 'DISCONNECTED' });
        });

        // Set context BEFORE initialization so it doesn't return undefined during long boot
        activeClients.set(sessionId, { client, qr: null, status: 'INITIALIZING' });
        await client.initialize();

        return client;
    } catch (error) {
        console.error('Error initializing WhatsApp session', error);
        await Device.findByIdAndUpdate(deviceId, { status: 'DISCONNECTED' });
        throw error;
    }
};

const getClient = (sessionId) => {
    return activeClients.get(sessionId);
};

const removeSession = async (sessionId) => {
    const session = activeClients.get(sessionId);
    if (session && session.client) {
        await session.client.destroy();
        activeClients.delete(sessionId);
    }
};

module.exports = {
    initializeSession,
    getClient,
    removeSession,
    activeClients
};
