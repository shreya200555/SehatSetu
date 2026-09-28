exports.initializeSignaling = (io) => {
  io.on('connection', (socket) => {
    console.log(`[WEBRTC] Socket connected: ${socket.id}`);

    socket.on('join-room', (data) => {
      const { roomId, userId, userName, role } = data;
      socket.join(roomId);
      console.log(`[WEBRTC] User ${userName} (${role}, socket: ${socket.id}) joined room: ${roomId}`);
      
      // Notify other participants in the room that a new user joined
      socket.to(roomId).emit('user-joined', { 
        userId, 
        userName, 
        role, 
        socketId: socket.id 
      });
    });

    socket.on('offer', (data) => {
      const { roomId, offer, to, user } = data;
      console.log(`[WEBRTC] Offer received for room: ${roomId}, target: ${to || 'all'}`);
      if (to) {
        io.to(to).emit('offer', { offer, from: socket.id, user });
      } else {
        socket.to(roomId).emit('offer', { offer, from: socket.id, user });
      }
    });

    socket.on('answer', (data) => {
      const { roomId, answer, to } = data;
      console.log(`[WEBRTC] Answer received for room: ${roomId}, target: ${to || 'all'}`);
      if (to) {
        io.to(to).emit('answer', { answer, from: socket.id });
      } else {
        socket.to(roomId).emit('answer', { answer, from: socket.id });
      }
    });

    socket.on('ice-candidate', (data) => {
      const { roomId, candidate, to } = data;
      console.log(`[WEBRTC] ICE candidate for room: ${roomId}, target: ${to || 'all'}`);
      if (to) {
        io.to(to).emit('ice-candidate', { candidate, from: socket.id });
      } else {
        socket.to(roomId).emit('ice-candidate', { candidate, from: socket.id });
      }
    });

    socket.on('call-ended', (data) => {
      const { roomId } = data;
      console.log(`[WEBRTC] Call ended event for room: ${roomId} from socket ${socket.id}`);
      if (roomId) {
        socket.to(roomId).emit('call-ended');
      }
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
      console.log(`[WEBRTC] Socket disconnected: ${socket.id}`);
    });
  });
};
