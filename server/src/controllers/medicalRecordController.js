const MedicalRecord = require('../models/MedicalRecord');

exports.getRecords = async (req, res, next) => {
  try {
    let query = {};
    if (req.user.role === 'patient') {
      query.patient = req.user._id;
    } else if (req.user.role === 'doctor') {
      query.doctor = req.user._id;
    }

    const records = await MedicalRecord.find(query)
      .populate('doctor', 'name email')
      .populate('patient', 'name email')
      .populate('consultation')
      .populate('appointment')
      .sort({ date: -1 });

    res.json(records);
  } catch (error) {
    next(error);
  }
};

exports.getRecordById = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id)
      .populate('doctor', 'name email')
      .populate('patient', 'name email')
      .populate('consultation')
      .populate('appointment');
      
    if (!record) {
      return res.status(404).json({ message: 'Medical record not found' });
    }

    // Security check: patients can only view their own records, doctors can only view records for their consultations
    if (req.user.role === 'patient' && record.patient._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this medical record' });
    }
    if (req.user.role === 'doctor' && record.doctor._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this medical record' });
    }

    res.json(record);
  } catch (error) {
    next(error);
  }
};
