function createRegisterHandler({ User, Patient, generateToken }) {
  return async (req, res, next) => {
    try {
      const {
        name,
        email,
        password,
        role,
        phone,
        age,
        gender,
        location,
      } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({ message: 'Name, email, and password are required' });
      }

      if (role !== undefined && role !== 'patient') {
        return res.status(403).json({ message: 'Public registration is only available for patients' });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const userExists = await User.findOne({ email: normalizedEmail });
      if (userExists) {
        return res.status(400).json({ message: 'User with this email already exists' });
      }

      const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: 'patient',
      });

      await Patient.create({
        user: user._id,
        age: age ? parseInt(age, 10) : undefined,
        gender: gender || 'Not specified',
        location: location || 'Rural Village',
        emergencyContact: {
          phone: phone || '',
        },
      });

      const token = generateToken(user._id, user.role);

      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token,
      });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { createRegisterHandler };