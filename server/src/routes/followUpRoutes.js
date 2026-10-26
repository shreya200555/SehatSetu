const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { createFollowUpController } = require('../controllers/followUpController');

const router = express.Router();
const controller = createFollowUpController();

router.use(authenticate);
router.get('/mine', authorize('patient'), controller.listMine);
router.get('/doctor', authorize('doctor'), controller.listDoctor);
router.get('/consultation/:consultationId', authorize('patient', 'doctor'), controller.getByConsultation);
router.post('/', authorize('doctor'), controller.schedule);
router.patch('/:id', authorize('doctor'), controller.update);
router.get('/:id/messages', authorize('patient', 'doctor'), controller.listMessages);
router.post('/:id/messages', authorize('patient', 'doctor'), controller.sendMessage);
router.post('/:id/respond', authorize('patient'), controller.respond);
router.post('/:id/acknowledge', authorize('patient'), controller.acknowledge);

module.exports = router;
