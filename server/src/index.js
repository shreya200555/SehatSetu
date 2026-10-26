const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });
if (!process.env.MONGODB_URI) {
  dotenv.config({ path: path.join(__dirname, '../.env') });
}

// Fail fast if JWT is not configured (also used by auth and Socket.IO)
require('./config/jwt');

// Import routes
const authRoutes = require('./routes/authRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const consultationRoutes = require('./routes/consultationRoutes');
const medicalRecordRoutes = require('./routes/medicalRecordRoutes');
const adminRoutes = require('./routes/adminRoutes');
const symptomCheckerRoutes = require('./routes/symptomCheckerRoutes');
const consultationReportRoutes = require('./routes/consultationReportRoutes');
const followUpRoutes = require('./routes/followUpRoutes');
const errorHandler = require('./middleware/errorHandler');

// Import sockets and seed
const { initializeSignaling } = require('./sockets/signaling');
const { seedDatabase } = require('./utils/seed');
const { createFollowUpScheduler } = require('./utils/followUpReminder');
const FollowUpReminder = require('./models/FollowUpReminder');
const {
  followUpUserRoom,
  serializeFollowUpNotification,
  setFollowUpIo,
} = require('./utils/followUpNotifications');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.use(express.json());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/medical-records', medicalRecordRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/symptom-checker', symptomCheckerRoutes);
app.use('/api/consultation-reports', consultationReportRoutes);
app.use('/api/follow-ups', followUpRoutes);

// ICE config endpoint
app.get('/api/ice-config', (req, res) => {
  const iceServers = [
    { urls: process.env.STUN_SERVER || 'stun:stun.l.google.com:19302' },
  ];
  if (process.env.TURN_SERVER && process.env.TURN_USERNAME && process.env.TURN_PASSWORD) {
    iceServers.push({
      urls: process.env.TURN_SERVER,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_PASSWORD,
    });
  }
  res.json({ iceServers });
});

app.use(errorHandler);

// Initialize Socket.io signaling
initializeSignaling(io);
setFollowUpIo(io);

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/sehatsetu';

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  .then(async () => {
    console.log('Connected to MongoDB successfully');
    if (process.env.SEED_DB === 'true') {
      await seedDatabase();
    }
    const followUpIntervalMs = Number(process.env.FOLLOW_UP_SCHEDULER_INTERVAL_MS) || 1000;
    createFollowUpScheduler({
      intervalMs: followUpIntervalMs,
      onDelivered: async (reminder) => {
        const populated = await FollowUpReminder.findById(reminder._id)
          .populate('doctor', 'name')
          .populate('appointment', 'date time status');
        if (!populated) return;
        io.to(followUpUserRoom(populated.patient)).emit(
          'follow-up:due',
          serializeFollowUpNotification(populated)
        );
      },
    }).start();
  })
  .catch((err) => {
    console.warn('MongoDB Connection Warning:', err.message);
    console.warn('Backend API running, but database features require MongoDB running at', MONGODB_URI);
  });
