const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { JWT_SECRET } = require('../config/jwt');
const {
  findAppointmentByRoomOrId,
  canJoinConsultation,
  consultationRoomIdForAppointment,
} = require('../utils/appointmentAccess');
const { followUpUserRoom } = require('../utils/followUpNotifications');

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function socketAuthMiddleware(socket, next) {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error('Authentication required'));
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      return next(new Error('Authentication failed'));
    }

    try {
      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return next(new Error('Authentication failed'));
      }
      socket.user = user;
      socket.data.consultationRoomId = null;
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });
}

function isAuthorizedForRoom(socket, roomId) {
  if (!roomId) {
    return false;
  }
  const trimmed = roomId.trim();
  if (socket.data.consultationRoomId && socket.data.consultationRoomId === trimmed) {
    return true;
  }
  if (socket.data.consultationAppointmentId && socket.data.consultationAppointmentId === trimmed) {
    return true;
  }
  return false;
}

function canonicalRoomId(socket) {
  return socket.data.consultationRoomId;
}

function rejectSignaling(socket, eventName, roomId) {
  console.warn(
    `[WEBRTC] Rejected unauthorized ${eventName} from socket ${socket.id} for room ${roomId || 'unknown'}`
  );
}

exports.initializeSignaling = (io) => {
  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    socket.join(followUpUserRoom(socket.user._id));
    console.log(`[WEBRTC] Socket connected: ${socket.id} (user: ${socket.user._id}, role: ${socket.user.role})`);

    socket.on('join-room', async (data) => {
      try {
        if (!data || !isNonEmptyString(data.roomId)) {
          socket.emit('join-room-error', { message: 'Invalid room identifier' });
          return;
        }

        const requestedRoomId = data.roomId.trim();
        const appointment = await findAppointmentByRoomOrId(requestedRoomId);
        const access = canJoinConsultation(socket.user, appointment);

        if (!access.allowed) {
          console.warn(
            `[WEBRTC] join-room denied for user ${socket.user._id}: ${access.message}`
          );
          socket.emit('join-room-error', { message: access.message });
          return;
        }

        const authorizedRoomId = consultationRoomIdForAppointment(appointment);
        if (requestedRoomId !== authorizedRoomId && requestedRoomId !== appointment._id.toString()) {
          socket.emit('join-room-error', { message: 'Invalid room identifier' });
          return;
        }

        const previousRoomId = socket.data.consultationRoomId;
        if (previousRoomId && previousRoomId !== authorizedRoomId) {
          socket.leave(previousRoomId);
          socket.to(previousRoomId).emit('user-left', { socketId: socket.id });
        }

        socket.data.consultationRoomId = authorizedRoomId;
        socket.data.consultationAppointmentId = appointment._id.toString();
        socket.join(authorizedRoomId);
        console.log(
          `[WEBRTC] User ${socket.user.name} (${socket.user.role}, socket: ${socket.id}) joined room: ${authorizedRoomId}`
        );

        socket.to(authorizedRoomId).emit('user-joined', {
          userId: socket.user._id.toString(),
          userName: socket.user.name,
          role: socket.user.role,
          socketId: socket.id,
        });

        socket.emit('join-room-success', { roomId: authorizedRoomId });
      } catch (error) {
        console.error('[WEBRTC] join-room error:', error.message);
        socket.emit('join-room-error', { message: 'Unable to join consultation room' });
      }
    });

    socket.on('leave-room', (data) => {
      const roomId = data?.roomId;
      if (!isNonEmptyString(roomId) || !isAuthorizedForRoom(socket, roomId.trim())) {
        rejectSignaling(socket, 'leave-room', roomId);
        return;
      }

      const room = canonicalRoomId(socket);
      console.log(`[WEBRTC] Socket ${socket.id} leaving room ${room}`);
      socket.leave(room);
      socket.to(room).emit('user-left', { socketId: socket.id });
      socket.data.consultationRoomId = null;
      socket.data.consultationAppointmentId = null;
    });

    socket.on('offer', (data) => {
      const roomId = data?.roomId;
      if (!data?.offer || !isNonEmptyString(roomId)) {
        rejectSignaling(socket, 'offer', roomId);
        return;
      }
      if (!isAuthorizedForRoom(socket, roomId.trim())) {
        rejectSignaling(socket, 'offer', roomId);
        return;
      }

      const room = canonicalRoomId(socket);
      const payloadUser = {
        _id: socket.user._id.toString(),
        name: socket.user.name,
        role: socket.user.role,
      };
      const { offer, to } = data;
      console.log(`[WEBRTC] Offer received for room: ${room}, target: ${to || 'all'}`);
      if (to) {
        io.to(to).emit('offer', { offer, from: socket.id, user: payloadUser });
      } else {
        socket.to(room).emit('offer', { offer, from: socket.id, user: payloadUser });
      }
    });

    socket.on('answer', (data) => {
      const roomId = data?.roomId;
      if (!data?.answer || !isNonEmptyString(roomId)) {
        rejectSignaling(socket, 'answer', roomId);
        return;
      }
      if (!isAuthorizedForRoom(socket, roomId.trim())) {
        rejectSignaling(socket, 'answer', roomId);
        return;
      }

      const room = canonicalRoomId(socket);
      const { answer, to } = data;
      console.log(`[WEBRTC] Answer received for room: ${room}, target: ${to || 'all'}`);
      if (to) {
        io.to(to).emit('answer', { answer, from: socket.id });
      } else {
        socket.to(room).emit('answer', { answer, from: socket.id });
      }
    });

    socket.on('ice-candidate', (data) => {
      const roomId = data?.roomId;
      if (!data?.candidate || !isNonEmptyString(roomId)) {
        rejectSignaling(socket, 'ice-candidate', roomId);
        return;
      }
      if (!isAuthorizedForRoom(socket, roomId.trim())) {
        rejectSignaling(socket, 'ice-candidate', roomId);
        return;
      }

      const room = canonicalRoomId(socket);
      const { candidate, to } = data;
      console.log(`[WEBRTC] ICE candidate for room: ${room}, target: ${to || 'all'}`);
      if (to) {
        io.to(to).emit('ice-candidate', { candidate, from: socket.id });
      } else {
        socket.to(room).emit('ice-candidate', { candidate, from: socket.id });
      }
    });

    socket.on('call-ended', (data) => {
      const roomId = data?.roomId;
      if (!isNonEmptyString(roomId)) {
        rejectSignaling(socket, 'call-ended', roomId);
        return;
      }
      if (!isAuthorizedForRoom(socket, roomId.trim())) {
        rejectSignaling(socket, 'call-ended', roomId);
        return;
      }

      const room = canonicalRoomId(socket);
      console.log(`[WEBRTC] Call ended event for room: ${room} from socket ${socket.id}`);
      socket.to(room).emit('call-ended', { socketId: socket.id });
    });

    socket.on('disconnecting', () => {
      socket.rooms.forEach((room) => {
        if (room !== socket.id) {
          console.log(`[WEBRTC] Socket ${socket.id} disconnecting from room ${room}`);
          socket.to(room).emit('user-left', { socketId: socket.id });
        }
      });
    });

    socket.on('disconnect', () => {
      socket.data.consultationRoomId = null;
      socket.data.consultationAppointmentId = null;
      console.log(`[WEBRTC] Socket disconnected: ${socket.id}`);
    });
  });
};
