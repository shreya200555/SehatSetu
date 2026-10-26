const {
  validateSymptomRequest,
  containsEmergencySymptoms,
  EMERGENCY_REPLY,
  getSymptomGuidance,
} = require('../utils/symptomChecker');

function createSymptomCheckerController({ getGuidance = getSymptomGuidance } = {}) {
  return async (req, res) => {
    const validation = validateSymptomRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ message: validation.message });
    }

    if (containsEmergencySymptoms(validation.message)) {
      return res.json({ reply: EMERGENCY_REPLY, emergency: true });
    }

    try {
      const reply = await getGuidance(validation);
      return res.json({ reply, emergency: false });
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 502;
      const fallbackMessage = status === 503
        ? 'The symptom checker is not configured yet.'
        : status === 429
          ? 'The AI health guide is busy right now. Please wait a moment and try again.'
          : status === 504
            ? 'The AI health guide took too long to respond. Please try again.'
            : 'Health guidance is temporarily unavailable. Please try again later.';
      return res.status(status).json({
        code: error.code || 'ai_unavailable',
        message: error.publicMessage || fallbackMessage,
      });
    }
  };
}

module.exports = { createSymptomCheckerController };