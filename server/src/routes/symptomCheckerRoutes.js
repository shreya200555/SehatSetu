const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { createAccountRateLimit } = require('../middleware/accountRateLimit');
const { createSymptomCheckerController } = require('../controllers/symptomCheckerController');

const router = express.Router();

router.use(authenticate, authorize('patient'), createAccountRateLimit());
router.post('/', createSymptomCheckerController());

module.exports = router;