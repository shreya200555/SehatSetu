export function appointmentRoomId(appointment) {
  return appointment?.roomId || appointment?._id || '';
}

export function isCurrentPeerEvent(eventSocketId, remoteSocketId) {
  if (!remoteSocketId) return false;
  if (!eventSocketId) return true;
  return String(eventSocketId) === String(remoteSocketId);
}

export function shouldEndCallFromRemote({
  eventSocketId,
  remoteSocketId,
  hasRemoteParticipant,
  hasConnectedPeer,
}) {
  if (!hasRemoteParticipant || !hasConnectedPeer) return false;
  return isCurrentPeerEvent(eventSocketId, remoteSocketId);
}
