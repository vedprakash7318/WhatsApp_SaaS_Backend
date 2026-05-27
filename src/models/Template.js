const mongoose = require('mongoose');

const templateSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    type: { type: String, enum: ['TEXT', 'MEDIA', 'BUTTON'], default: 'TEXT' },
    content: { type: String, default: '' },
    mediaUrl: { type: String }, // For media messages
    mediaType: { type: String }, // e.g. 'image', 'video', 'document'
    buttons: [{
        btnType: { type: String }, // 'url', 'call', 'reply'
        text: { type: String },
        value: { type: String }
    }]
}, { timestamps: true });

module.exports = mongoose.model('Template', templateSchema);
