const Device = require('../models/Device');
const { initializeSession, getClient, removeSession } = require('../services/whatsappService');
const { v4: uuidv4 } = require('uuid');

exports.addDevice = async (req, res) => {
    try {
        const userId = req.user.id;

        const userCount = await Device.countDocuments({ userId });
        if (userCount >= req.user.deviceLimit) {
            return res.status(400).json({ success: false, message: 'Device limit reached for your plan' });
        }

        const sessionId = uuidv4();
        const newDevice = await Device.create({
            userId,
            sessionId,
            status: 'DISCONNECTED'
        });

        initializeSession(newDevice._id, sessionId);

        res.status(201).json({ success: true, device: newDevice });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

exports.getDevices = async (req, res) => {
   try {
       const devices = await Device.find({ userId: req.user.id });
       res.json({ success: true, devices });
   } catch (error) {
       res.status(500).json({ success: false, message: 'Server Error' });
   }
};

exports.getDeviceQr = async (req, res) => {
    try {
        const { deviceId } = req.params;
        const device = await Device.findOne({ _id: deviceId, userId: req.user.id });
        
        if (!device) return res.status(404).json({ success: false, message: 'Device not found' });

        let session = getClient(device.sessionId);
        if (!session) {
            initializeSession(device._id, device.sessionId);
            return res.json({ success: true, status: 'INITIALIZING', qr: null, message: 'Re-initializing session, please refresh soon.' });
        }

        res.json({ success: true, status: session.status, qr: session.qr });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

exports.deleteDevice = async (req, res) => {
    try {
        const { deviceId } = req.params;
        const device = await Device.findOneAndDelete({ _id: deviceId, userId: req.user.id });

        if (!device) return res.status(404).json({ success: false, message: 'Device not found' });

        await removeSession(device.sessionId);

        res.json({ success: true, message: 'Device removed' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};
