const express = require('express');
const router = express.Router();
const { createCampaign, getCampaigns, startCampaign, getCampaignLogs } = require('../controllers/campaignController');
const { protect } = require('../middleware/authMiddleware');

router.post('/', protect, createCampaign);
router.get('/', protect, getCampaigns);
router.post('/:campaignId/start', protect, startCampaign);
router.get('/:campaignId/logs', protect, getCampaignLogs);

module.exports = router;
