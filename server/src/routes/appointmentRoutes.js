const express = require('express');
const { createAppointment, getAppointments, updateAppointment, getAllAppointments } = require('../controllers/appointmentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/', createAppointment);
router.get('/', getAppointments);
router.patch('/:id', updateAppointment);
router.get('/all', authorize('admin'), getAllAppointments);

module.exports = router;
