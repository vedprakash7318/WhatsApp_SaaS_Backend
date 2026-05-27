const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Device', required: true },
    contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact' },
    phoneNumber: { type: String, required: true },
    status: { type: String, enum: ['SENT', 'FAILED', 'DELIVERED', 'READ'], default: 'SENT' },
    error: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Log', logSchema);
