const express = require('express');
const router = express.Router();
const { createTag, getTags, deleteTag } = require('../controllers/tagController');
const { protect } = require('../middleware/authMiddleware');

router.post('/', protect, createTag);
router.get('/', protect, getTags);
router.delete('/:tagId', protect, deleteTag);

module.exports = router;
