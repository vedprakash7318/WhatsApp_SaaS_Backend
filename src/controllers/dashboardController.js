const Campaign = require('../models/Campaign');
const Log = require('../models/Log');

exports.getStats = async (req, res) => {
    try {
        const userId = req.user.id;
        const totalSentCount = await Log.countDocuments({ userId, status: 'SENT' });
        const totalFailedCount = await Log.countDocuments({ userId, status: 'FAILED' });
        const activeCampaigns = await Campaign.countDocuments({ userId, status: { $in: ['RUNNING', 'QUEUED'] } });
        
        const recentCampaigns = await Campaign.find({ userId }).sort({ createdAt: -1 }).limit(5);
        
        res.json({
            success: true,
            stats: {
                sent: totalSentCount,
                delivered: totalSentCount, 
                failed: totalFailedCount,
                active: activeCampaigns
            },
            recentCampaigns
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};
