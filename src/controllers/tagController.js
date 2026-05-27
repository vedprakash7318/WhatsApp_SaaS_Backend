const Tag = require('../models/Tag');

exports.createTag = async (req, res) => {
    try {
        const { name, color } = req.body;
        const tag = await Tag.create({ userId: req.user.id, name, color });
        res.status(201).json({ success: true, tag });
    } catch (err) {
        if(err.code === 11000) return res.status(400).json({ success: false, message: 'Tag already exists' });
        res.status(500).json({ success: false, message: 'Server error' });
    }
}

exports.getTags = async (req, res) => {
    try {
        const tags = await Tag.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json({ success: true, tags });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
}

exports.deleteTag = async (req, res) => {
    try {
        await Tag.findOneAndDelete({ _id: req.params.tagId, userId: req.user.id });
        res.json({ success: true, message: 'Tag deleted' });
    } catch(err) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
}
