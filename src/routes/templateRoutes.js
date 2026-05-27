const express = require('express');
const router = express.Router();
const { createTemplate, getTemplates, deleteTemplate, uploadMedia } = require('../controllers/templateController');
const { protect } = require('../middleware/authMiddleware');
const multer = require('multer');
const fs = require('fs');

const mediaDir = 'uploads/media/';
if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: mediaDir,
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`);
    }
});
const upload = multer({ storage });

router.post('/', protect, createTemplate);
router.get('/', protect, getTemplates);
router.delete('/:templateId', protect, deleteTemplate);
router.post('/upload-media', protect, upload.single('file'), uploadMedia);

module.exports = router;
