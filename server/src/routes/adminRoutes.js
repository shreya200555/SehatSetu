const express = require('express');
const { getStats, getRecentActivity } = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin'));

router.get('/stats', getStats);
router.get('/activity', getRecentActivity);

module.exports = router;
