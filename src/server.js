const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

process.on('uncaughtException', (err) => {
    if(err.code === 'ECONNREFUSED' && err.port === 6379) return;
    console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (err) => {
    if(err.code === 'ECONNREFUSED' && err.port === 6379) return;
    console.error('Unhandled Rejection:', err);
});

dotenv.config();

const path = require('path');
const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json());

// Serve static media
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Setup routers
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/devices', require('./routes/deviceRoutes'));
app.use('/api/contacts', require('./routes/contactRoutes'));
app.use('/api/templates', require('./routes/templateRoutes'));
app.use('/api/campaigns', require('./routes/campaignRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/tags', require('./routes/tagRoutes'));

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date() });
});

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/saas_whatsapp';

mongoose.connect(MONGODB_URI)
    .then(async () => {
        console.log('Connected to MongoDB');

        // Auto-reconnect previously connected WhatsApp sessions
        const Device = require('./models/Device');
        const { initializeSession } = require('./services/whatsappService');
        const connectedDevices = await Device.find({ status: 'CONNECTED' });
        for (const device of connectedDevices) {
            console.log(`Auto-reconnecting device: ${device.phoneNumber || device.sessionId}`);
            initializeSession(device._id, device.sessionId).catch(e => console.error(e));
        }

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err);
    });
