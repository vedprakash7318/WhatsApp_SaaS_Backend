const express = require('express');
const router = express.Router();
const multer = require('multer');
const { createContact, getContacts, uploadCsv, updateContact, deleteContact } = require('../controllers/contactController');
const { protect } = require('../middleware/authMiddleware');

const upload = multer({ dest: 'uploads/' });

router.post('/', protect, createContact);
router.get('/', protect, getContacts);
router.put('/:id', protect, updateContact);
router.delete('/:id', protect, deleteContact);
router.post('/upload', protect, upload.single('file'), uploadCsv);

module.exports = router;
