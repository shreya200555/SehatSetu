export function mapJoinRoomError(serverMessage) {
  if (!serverMessage || typeof serverMessage !== 'string') {
    return 'Unable to join this consultation. Please return to your dashboard and try again.';
  }

  const message = serverMessage.trim();

  if (message === 'Invalid room identifier' || message === 'Appointment not found') {
    return 'This consultation link is invalid or no longer available.';
  }

  if (message.includes('Not authorized')) {
    return 'You do not have permission to join this consultation.';
  }

  if (message.includes('Consultation is not available for appointment status')) {
    if (message.includes('"pending"')) {
      return 'This appointment has not been confirmed yet. Wait for the doctor to confirm before joining.';
    }
    if (message.includes('"completed"')) {
      return 'This consultation has already been completed.';
    }
    if (message.includes('"cancelled"')) {
      return 'This appointment was cancelled and cannot be joined.';
    }
    return 'This consultation is not available right now.';
  }

  if (message === 'Unable to join consultation room') {
    return 'We could not connect you to the consultation room. Please try again later.';
  }

  return 'Unable to join this consultation. Please return to your dashboard and try again.';
}

export function mapMediaAccessError(error) {
  if (!error) {
    return 'Could not access your camera or microphone.';
  }

  const name = error.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera or microphone access was denied. Allow permissions in your browser settings and reload the page to try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera or microphone was found on this device. Connect a device or use a different browser.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your camera or microphone is in use by another application. Close other apps and try again.';
  }
  if (name === 'OverconstrainedError') {
    return 'Your device does not support the required camera or microphone settings.';
  }
  if (name === 'SecurityError') {
    return 'Media access is blocked in this browser context. Use HTTPS and check browser permissions.';
  }

  return 'Could not access your camera or microphone. Check device permissions and try again.';
}

export function mapWebRtcSessionError(codeOrMessage) {
  const value = String(codeOrMessage || '');

  if (value === 'JOIN_TIMEOUT') {
    return 'Timed out while joining the consultation room. Check your connection and try again.';
  }
  if (value === 'SOCKET_TIMEOUT' || value === 'SOCKET_DISCONNECTED') {
    return 'Could not connect to the consultation server. Check your internet connection and try again.';
  }
  if (value === 'OFFER_FAILED' || value === 'ANSWER_FAILED') {
    return 'Could not establish the video connection. Try leaving and rejoining the consultation.';
  }
  if (value === 'ICE_FAILED') {
    return 'The video connection failed due to network issues. You may still be able to rejoin from your dashboard.';
  }
  if (value === 'REMOTE_LEFT') {
    return 'The other participant left the consultation.';
  }

  if (value.includes('Not authorized') || value.includes('Consultation is not available')) {
    return mapJoinRoomError(value);
  }

  return mapJoinRoomError(value);
}

export function mapBookingError(status, message) {
  const serverMessage = typeof message === 'string' ? message.trim() : '';

  if (status === 409) {
    return serverMessage || 'This time slot is no longer available. Please choose another time.';
  }
  if (status === 400) {
    return serverMessage || 'Please check the date and time you selected.';
  }
  if (status === 404) {
    return serverMessage || 'The selected doctor could not be found.';
  }

  return serverMessage || 'Failed to book appointment. Please try again.';
}
