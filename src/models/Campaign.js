const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    templateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Template', required: true },
    devices: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Device' }], // Devices to use
    contacts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Contact' }], // Or can be reference to tags
    status: { type: String, enum: ['DRAFT', 'QUEUED', 'RUNNING', 'PAUSED', 'COMPLETED', 'FAILED'], default: 'DRAFT' },
    totalContacts: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    minDelay: { type: Number, default: 5 }, // in seconds
    maxDelay: { type: Number, default: 15 },
}, { timestamps: true });

module.exports = mongoose.model('Campaign', campaignSchema);
