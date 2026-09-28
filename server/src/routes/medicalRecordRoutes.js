const express = require('express');
const { getRecords, getRecordById } = require('../controllers/medicalRecordController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', getRecords);
router.get('/:id', getRecordById);

module.exports = router;
