const { v4: uuidv4 } = require('uuid');

exports.generateRoomId = () => {
  return `room_${uuidv4()}`;
};

exports.formatDate = (date) => {
  return new Date(date).toLocaleDateString();
};
