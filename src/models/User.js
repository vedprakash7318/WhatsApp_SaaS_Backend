const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    plan: { type: String, enum: ['Free', 'Basic', 'Pro'], default: 'Free' },
    messageLimit: { type: Number, default: 100 }, // Daily limit depending on plan
    deviceLimit: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
