const mongoose = require('mongoose');
const { Client, LocalAuth } = require('whatsapp-web.js');
const Device = require('./src/models/Device');
const dotenv = require('dotenv');

dotenv.config();

async function testSendMessage() {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/saas_whatsapp');
    console.log('Connected to MongoDB');

    const device = await Device.findOne({ status: 'CONNECTED' });
    if (!device) {
        console.log('No connected device found.');
        process.exit(1);
    }

    console.log(`Using device: ${device.phoneNumber || device.sessionId}`);

    const client = new Client({
        authStrategy: new LocalAuth({ clientId: device.sessionId }),
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('ready', async () => {
        console.log('Client is ready!');
        try {
            const chatId = '916394296293@c.us'; 
            console.log(`Sending test message 1 (empty string)...`);
            try {
                await client.sendMessage(chatId, '');
                console.log('Message 1 sent successfully!');
            } catch (err) {
                console.error('Message 1 failed:', err.message);
            }

            console.log(`Sending test message 2 (options)...`);
            try {
                await client.sendMessage(chatId, 'Hello', {});
                console.log('Message 2 sent successfully!');
            } catch (err) {
                console.error('Message 2 failed:', err.message);
            }
        } catch (error) {
            console.error('Failed to send message:', error.message);
        }
        setTimeout(() => process.exit(0), 5000);
    });

    client.initialize().catch(err => {
        console.error('Init error:', err);
        process.exit(1);
    });
}

testSendMessage();
