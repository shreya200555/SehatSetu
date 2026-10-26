const express = require('express');
const {
	createAppointment,
	getAppointments,
	getAppointmentById,
	updateAppointment,
	getAllAppointments,
} = require('../controllers/appointmentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/', createAppointment);
router.get('/', authorize('patient', 'doctor'), getAppointments);
router.get('/all', authorize('admin'), getAllAppointments);
router.get('/:id', authorize('patient', 'doctor'), getAppointmentById);
router.patch('/:id', authorize('patient', 'doctor'), updateAppointment);

module.exports = router;
