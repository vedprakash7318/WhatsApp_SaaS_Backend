const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sessionId: { type: String, required: true, unique: true },
    phoneNumber: { type: String }, // Populated when connected
    status: { type: String, enum: ['DISCONNECTED', 'CONNECTED', 'CONNECTING', 'BANNED'], default: 'DISCONNECTED' },
}, { timestamps: true });

module.exports = mongoose.model('Device', deviceSchema);
