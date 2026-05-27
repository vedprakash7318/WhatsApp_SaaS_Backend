const express = require('express');
const router = express.Router();
const { addDevice, getDevices, getDeviceQr, deleteDevice } = require('../controllers/deviceController');
const { protect } = require('../middleware/authMiddleware');

router.post('/', protect, addDevice);
router.get('/', protect, getDevices);
router.get('/:deviceId/qr', protect, getDeviceQr);
router.delete('/:deviceId', protect, deleteDevice);

module.exports = router;
