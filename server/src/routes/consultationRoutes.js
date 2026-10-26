const express = require('express');
const { createConsultation, getConsultation, getConsultationByAppointment } = require('../controllers/consultationController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/', authorize('doctor'), createConsultation);
router.get('/:id', getConsultation);
router.get('/appointment/:appointmentId', getConsultationByAppointment);

module.exports = router;
