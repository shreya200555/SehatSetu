const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { createAccountRateLimit } = require('../middleware/accountRateLimit');
const { createConsultationReportController } = require('../controllers/consultationReportController');

const router = express.Router();
const controller = createConsultationReportController();

router.use(authenticate);
router.post('/', authorize('patient'), createAccountRateLimit({ limit: 4 }), controller.generate);
router.get('/mine', authorize('patient'), controller.listOwn);
router.get('/shared', authorize('doctor'), controller.listSharedWithDoctor);
router.get('/:id', authorize('patient', 'doctor'), controller.getById);
router.patch('/:id/draft', authorize('patient'), controller.saveDraft);
router.post('/:id/share', authorize('patient'), controller.share);
router.patch('/:id/review', authorize('doctor'), controller.markReviewed);

module.exports = router;