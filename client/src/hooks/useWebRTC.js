import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';
import {
  mapJoinRoomError,
  mapMediaAccessError,
  mapWebRtcSessionError,
} from '../utils/consultationMessages';
import { createIceCandidateQueue } from '../utils/iceCandidateQueue';
import {
  isCurrentPeerEvent,
  shouldEndCallFromRemote,
} from '../utils/consultationSession';

const JOIN_ROOM_TIMEOUT_MS = 15000;
const SOCKET_CONNECT_TIMEOUT_MS = 12000;
const REMOTE_LEFT_NOTICE = mapWebRtcSessionError('REMOTE_LEFT');

export const useWebRTC = (socket, roomId, user) => {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [networkQuality, setNetworkQuality] = useState('connecting');
  const [remoteUser, setRemoteUser] = useState(null);
  const [connectionState, setConnectionState] = useState('new');
  const [consultationStartTime, setConsultationStartTime] = useState(null);
  const [isCallEnded, setIsCallEnded] = useState(false);
  const [sessionError, setSessionError] = useState(null);
  const [sessionNotice, setSessionNotice] = useState(null);
  const [joinState, setJoinState] = useState('idle');

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const previousInboundAudioStatsRef = useRef(null);
  const previousInboundStatsRef = useRef(null);
  const previousInboundStatsPcRef = useRef(null);
  const remoteSocketIdRef = useRef(null);
  const remotePeerActiveRef = useRef(false);
  const peerConnectionReadyRef = useRef(false);
  const roomJoinedRef = useRef(false);
  const iceQueueRef = useRef(null);
  const statsIntervalRef = useRef(null);
  const initGenerationRef = useRef(0);
  const consultationStartTimeRef = useRef(null);

  // EXPERIMENT 1: WebRTC connection setup timing.
  const webRtcSetupStartRef = useRef(null);
  const webRtcSetupLoggedRef = useRef(false);

  const endCallLocally = useCallback((markCallEnded = false) => {
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }

    if (iceQueueRef.current) {
      iceQueueRef.current.close();
      iceQueueRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    remoteSocketIdRef.current = null;
    remotePeerActiveRef.current = false;
    peerConnectionReadyRef.current = false;
    roomJoinedRef.current = false;

    setLocalStream(null);
    setRemoteStream(null);
    setRemoteUser(null);
    setIsConnected(false);
    setConnectionState('closed');

    if (markCallEnded) {
      setIsCallEnded(true);
    }
  }, []);

  const endCall = useCallback(() => {
    if (socket?.connected) {
      socket.emit('call-ended', { roomId });
      socket.emit('leave-room', { roomId });
      roomJoinedRef.current = false;
    }

    endCallLocally(true);
  }, [socket, roomId, endCallLocally]);

  useEffect(() => {
    if (!roomId || !user) {
      return undefined;
    }

    if (!socket) {
      setSessionError(
        'Could not connect to the consultation server. Please sign in again or refresh the page.'
      );
      setJoinState('failed');
      return undefined;
    }

    const generation = initGenerationRef.current + 1;
    initGenerationRef.current = generation;

    let mounted = true;

    remoteSocketIdRef.current = null;
    remotePeerActiveRef.current = false;
    peerConnectionReadyRef.current = false;
    roomJoinedRef.current = false;

    const socketHandlers = new Map();

    const attachSocketHandler = (event, handler) => {
      socketHandlers.set(event, handler);
      socket.on(event, handler);
    };

    const detachSocketHandlers = () => {
      socketHandlers.forEach((handler, event) => {
        socket.off(event, handler);
      });

      socketHandlers.clear();
    };

    const failSession = (
      codeOrMessage,
      { markEnded = false, notice = null, mapped = false } = {}
    ) => {
      if (!mounted || generation !== initGenerationRef.current) {
        return;
      }

      setSessionError(
        mapped ? codeOrMessage : mapWebRtcSessionError(codeOrMessage)
      );

      if (notice) {
        setSessionNotice(notice);
      }

      setJoinState('failed');
      endCallLocally(markEnded);
    };

    const waitForSocketConnection = () =>
      new Promise((resolve, reject) => {
        if (socket.connected) {
          resolve();
          return;
        }

        const timeoutId = setTimeout(() => {
          cleanup();
          reject(new Error('SOCKET_TIMEOUT'));
        }, SOCKET_CONNECT_TIMEOUT_MS);

        const onConnect = () => {
          cleanup();
          resolve();
        };

        const onConnectError = () => {
          cleanup();
          reject(new Error('SOCKET_DISCONNECTED'));
        };

        const cleanup = () => {
          clearTimeout(timeoutId);
          socket.off('connect', onConnect);
          socket.off('connect_error', onConnectError);
        };

        socket.on('connect', onConnect);
        socket.on('connect_error', onConnectError);
      });

    const waitForRoomJoin = () =>
      new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          cleanup();
          reject(new Error('JOIN_TIMEOUT'));
        }, JOIN_ROOM_TIMEOUT_MS);

        const onSuccess = (payload) => {
          cleanup();
          resolve(payload);
        };

        const onError = ({ message }) => {
          cleanup();
          reject(new Error(message || 'JOIN_DENIED'));
        };

        const cleanup = () => {
          clearTimeout(timeoutId);
          socket.off('join-room-success', onSuccess);
          socket.off('join-room-error', onError);
        };

        socket.on('join-room-success', onSuccess);
        socket.on('join-room-error', onError);

        socket.emit('join-room', { roomId });
      });

    const acquireLocalMedia = async () => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch (primaryError) {
        if (
          primaryError?.name === 'NotFoundError' ||
          primaryError?.name === 'DevicesNotFoundError'
        ) {
          try {
            const audioOnly =
              await navigator.mediaDevices.getUserMedia({
                video: false,
                audio: true,
              });

            if (mounted) {
              setSessionNotice(
                'No camera detected. Continuing with audio only.'
              );
              setIsCameraOff(true);
            }

            return audioOnly;
          } catch (audioError) {
            throw audioError;
          }
        }

        throw primaryError;
      }
    };

    const initWebRTC = async () => {
      // EXPERIMENT 1: Start timing WebRTC initialization.
      webRtcSetupStartRef.current = performance.now();
      webRtcSetupLoggedRef.current = false;

      console.info('[EXPERIMENT] WebRTC setup timing started');

      setSessionError(null);
      setSessionNotice(null);
      setJoinState('joining');
      setIsCallEnded(false);
      setNetworkQuality('connecting');
      setConnectionState('new');

      try {
        await waitForSocketConnection();

        if (!mounted || generation !== initGenerationRef.current) {
          return;
        }

        const stream = await acquireLocalMedia();

        if (!mounted || generation !== initGenerationRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);

        let iceServers = [
          { urls: 'stun:stun.l.google.com:19302' },
        ];

        try {
          const iceResponse = await api.get('/ice-config');

          if (iceResponse.data?.iceServers?.length) {
            iceServers = iceResponse.data.iceServers;
          }
        } catch (e) {
          console.warn(
            '[WEBRTC] Could not fetch ICE config, falling back to public STUN'
          );
        }

        const pc = new RTCPeerConnection({ iceServers });
        pcRef.current = pc;

        const iceQueue = createIceCandidateQueue(pc, {
          onError: (error) =>
            console.error(
              '[WEBRTC] Error adding ICE candidate:',
              error
            ),
        });

        iceQueueRef.current = iceQueue;

        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

        pc.ontrack = (event) => {
          if (mounted && event.streams?.[0]) {
            setRemoteStream(event.streams[0]);
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate && socket.connected) {
            socket.emit('ice-candidate', {
              roomId,
              candidate: event.candidate,
              to: remoteSocketIdRef.current,
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (
            !mounted ||
            generation !== initGenerationRef.current
          ) {
            return;
          }

          setConnectionState(pc.connectionState);
          setIsConnected(pc.connectionState === 'connected');

          if (pc.connectionState === 'connected') {
            peerConnectionReadyRef.current = true;

            // Log the first successful setup measurement.
            if (
              !webRtcSetupLoggedRef.current &&
              webRtcSetupStartRef.current !== null
            ) {
              const setupSeconds =
                (performance.now() -
                  webRtcSetupStartRef.current) /
                1000;

              webRtcSetupLoggedRef.current = true;

              console.info(
                `[EXPERIMENT] WebRTC setup completed in ${setupSeconds.toFixed(3)} seconds`
              );
            }
          } else if (
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed'
          ) {
            peerConnectionReadyRef.current = false;
          }

          if (
            pc.connectionState === 'connected' &&
            !consultationStartTimeRef.current
          ) {
            consultationStartTimeRef.current = new Date();
            setConsultationStartTime(
              consultationStartTimeRef.current
            );
          }

          if (pc.connectionState === 'failed') {
            failSession('ICE_FAILED');
          }
        };

        // The remaining socket handlers and network statistics
        // collection continue in Part 2.
                const handleUserJoined = async (joinedUser) => {
          if (
            !mounted ||
            generation !== initGenerationRef.current ||
            !pcRef.current
          ) {
            return;
          }

          remoteSocketIdRef.current = joinedUser.socketId;
          remotePeerActiveRef.current = true;
          setRemoteUser(joinedUser);

          setSessionNotice((current) =>
            current === REMOTE_LEFT_NOTICE ? null : current
          );

          try {
            const offer = await pcRef.current.createOffer();

            await pcRef.current.setLocalDescription(offer);

            socket.emit('offer', {
              roomId,
              offer,
              to: joinedUser.socketId,
              user: {
                _id: user._id,
                name: user.name,
                role: user.role,
              },
            });
          } catch (err) {
            console.error(
              '[WEBRTC] Error creating offer:',
              err
            );

            failSession('OFFER_FAILED');
          }
        };

        const handleOffer = async (data) => {
          if (
            !mounted ||
            generation !== initGenerationRef.current ||
            !pcRef.current
          ) {
            return;
          }

          remoteSocketIdRef.current = data.from;
          remotePeerActiveRef.current = true;

          setSessionNotice((current) =>
            current === REMOTE_LEFT_NOTICE ? null : current
          );

          if (data.user) {
            setRemoteUser(data.user);
          }

          try {
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(data.offer)
            );

            await iceQueue.flush();

            const answer = await pcRef.current.createAnswer();

            await pcRef.current.setLocalDescription(answer);

            socket.emit('answer', {
              roomId,
              answer,
              to: data.from,
            });
          } catch (err) {
            console.error(
              '[WEBRTC] Error handling offer:',
              err
            );

            failSession('ANSWER_FAILED');
          }
        };

        const handleAnswer = async (data) => {
          if (
            !mounted ||
            generation !== initGenerationRef.current ||
            !pcRef.current
          ) {
            return;
          }

          try {
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(data.answer)
            );

            await iceQueue.flush();
          } catch (err) {
            console.error(
              '[WEBRTC] Error handling answer:',
              err
            );

            failSession('ANSWER_FAILED');
          }
        };

        const handleIceCandidate = async (data) => {
          if (
            !mounted ||
            generation !== initGenerationRef.current ||
            !pcRef.current
          ) {
            return;
          }

          try {
            await iceQueue.add(
              new RTCIceCandidate(data.candidate)
            );
          } catch (err) {
            console.error(
              '[WEBRTC] Error adding ICE candidate:',
              err
            );
          }
        };

        const handleUserLeft = (data) => {
          if (
            !mounted ||
            generation !== initGenerationRef.current
          ) {
            return;
          }

          if (
            !isCurrentPeerEvent(
              data?.socketId,
              remoteSocketIdRef.current
            )
          ) {
            return;
          }

          remoteSocketIdRef.current = null;
          remotePeerActiveRef.current = false;
          peerConnectionReadyRef.current = false;

          setRemoteStream(null);
          setRemoteUser(null);
          setIsConnected(false);
          setConnectionState('disconnected');
          setSessionNotice(REMOTE_LEFT_NOTICE);
        };

        const handleCallEnded = (data) => {
          if (
            !mounted ||
            generation !== initGenerationRef.current
          ) {
            return;
          }

          if (
            !shouldEndCallFromRemote({
              eventSocketId: data?.socketId,
              remoteSocketId: remoteSocketIdRef.current,
              hasRemoteParticipant: remotePeerActiveRef.current,
              hasConnectedPeer: peerConnectionReadyRef.current,
            })
          ) {
            console.warn(
              '[WEBRTC] Ignored call-ended from a stale consultation participant'
            );
            return;
          }

          endCallLocally(true);
        };

        const handleSocketDisconnect = () => {
          if (
            !mounted ||
            generation !== initGenerationRef.current
          ) {
            return;
          }

          failSession('SOCKET_DISCONNECTED');
        };

        attachSocketHandler('user-joined', handleUserJoined);
        attachSocketHandler('offer', handleOffer);
        attachSocketHandler('answer', handleAnswer);
        attachSocketHandler(
          'ice-candidate',
          handleIceCandidate
        );
        attachSocketHandler('user-left', handleUserLeft);
        attachSocketHandler('call-ended', handleCallEnded);
        attachSocketHandler(
          'disconnect',
          handleSocketDisconnect
        );

        await waitForRoomJoin();

        if (
          !mounted ||
          generation !== initGenerationRef.current
        ) {
          return;
        }

        roomJoinedRef.current = true;
        setJoinState('joined');

        // EXPERIMENT 2: Collect WebRTC network statistics
        // approximately every three seconds.
        statsIntervalRef.current = setInterval(async () => {
          const pc = pcRef.current;

          if (
            !pc ||
            pc.connectionState !== 'connected'
          ) {
            return;
          }

          try {
            const stats = await pc.getStats();

            let rttMs = null;
            let audioJitterMs = null;

            let inboundPacketsReceived = 0;
            let inboundPacketsLost = 0;
            let inboundPacketsCountFound = false;

            let outboundAudioPacketsSent = 0;
            let outboundPacketsCountFound = false;

            let selectedCandidatePairId = null;

// Prefer the candidate pair explicitly selected by the transport.
stats.forEach((report) => {
  if (
    report.type === 'transport' &&
    report.selectedCandidatePairId
  ) {
    selectedCandidatePairId = report.selectedCandidatePairId;
  }
});

// Fallback: use a nominated, succeeded candidate pair.
if (!selectedCandidatePairId) {
  stats.forEach((report) => {
    if (
      report.type === 'candidate-pair' &&
      report.state === 'succeeded' &&
      report.nominated
    ) {
      selectedCandidatePairId = report.id;
    }
  });
}

// Read RTT only from the selected candidate pair.
if (selectedCandidatePairId) {
  const selectedPair = stats.get(selectedCandidatePairId);

  if (
    selectedPair &&
    selectedPair.type === 'candidate-pair' &&
    typeof selectedPair.currentRoundTripTime === 'number'
  ) {
    rttMs = selectedPair.currentRoundTripTime * 1000;
  }
}

            // Collect incoming audio RTP statistics.
            stats.forEach((report) => {
              if (
                report.type === 'inbound-rtp' &&
                !report.isRemote &&
                (
                  report.kind === 'audio' ||
                  report.mediaType === 'audio'
                )
              ) {
                if (
                  typeof report.packetsReceived === 'number' &&
                  typeof report.packetsLost === 'number'
                ) {
                  inboundPacketsReceived +=
                    report.packetsReceived;

                  inboundPacketsLost += report.packetsLost;
                  inboundPacketsCountFound = true;
                }

                if (typeof report.jitter === 'number') {
                  audioJitterMs = report.jitter * 1000;
                }
              }

              // Collect outgoing audio RTP statistics.
              if (
                report.type === 'outbound-rtp' &&
                !report.isRemote &&
                (
                  report.kind === 'audio' ||
                  report.mediaType === 'audio'
                ) &&
                typeof report.packetsSent === 'number'
              ) {
                outboundAudioPacketsSent +=
                  report.packetsSent;

                outboundPacketsCountFound = true;
              }
            });

            // Calculate incoming audio packet-loss percentage.
            // Negative loss values are clamped to zero because
            // browser reports can sometimes contain negative values.
            let mediaPacketLossPercent = null;

if (inboundPacketsCountFound) {
  const currentStats = {
    received: inboundPacketsReceived,
    lost: inboundPacketsLost,
  };

  // Reset previous counters when the peer connection changes.
  if (previousInboundStatsPcRef.current !== pc) {
    previousInboundStatsPcRef.current = pc;
    previousInboundStatsRef.current = null;
  }

  const previousStats = previousInboundStatsRef.current;

  // Save current counters for the next sample.
  previousInboundStatsRef.current = currentStats;

  // Calculate loss only when a previous sample exists.
  if (previousStats !== null) {
    const receivedDelta =
      currentStats.received - previousStats.received;

    const lostDelta =
      currentStats.lost - previousStats.lost;

    // Ignore counter resets or invalid negative deltas.
    if (receivedDelta >= 0 && lostDelta >= 0) {
      const nonNegativeLostDelta = Math.max(lostDelta, 0);

      const intervalPackets =
        receivedDelta + nonNegativeLostDelta;

      if (intervalPackets > 0) {
        mediaPacketLossPercent =
          (nonNegativeLostDelta / intervalPackets) * 100;
      }
    }
  }
}

            // Classify quality only when both RTT and packet-loss
            // measurements are available.
            let quality = 'UNKNOWN';

            if (
              rttMs !== null &&
              mediaPacketLossPercent !== null
            ) {
              if (
                rttMs < 150 &&
                mediaPacketLossPercent < 2
              ) {
                quality = 'GOOD';
              } else if (
                rttMs < 300 &&
                mediaPacketLossPercent < 5
              ) {
                quality = 'MODERATE';
              } else {
                quality = 'POOR';
              }
            }

            if (mounted) {
              setNetworkQuality(quality);
            }

            console.info(
              '[EXPERIMENT] WebRTC network sample',
              {
                timestamp: new Date().toISOString(),
                connectionState: pc.connectionState,
                rttMs,
                audioJitterMs,

                inboundPacketsReceived:
                  inboundPacketsCountFound
                    ? inboundPacketsReceived
                    : null,

                inboundPacketsLost:
                  inboundPacketsCountFound
                    ? inboundPacketsLost
                    : null,

                mediaPacketLossPercent,

                outboundAudioPacketsSent:
                  outboundPacketsCountFound
                    ? outboundAudioPacketsSent
                    : null,

                selectedCandidatePairId,
                networkQuality: quality,
              }
            );
          } catch (e) {
            console.warn(
              '[EXPERIMENT] Could not collect WebRTC network statistics:',
              e
            );
          }
        }, 3000);
              } catch (err) {
        console.error(
          '[WEBRTC] Session initialization failed:',
          err
        );

        if (
          !mounted ||
          generation !== initGenerationRef.current
        ) {
          return;
        }

        const message = err?.message || '';

        if (
          message === 'JOIN_DENIED' ||
          message.includes('Consultation') ||
          message.includes('Not authorized') ||
          message.includes('Appointment') ||
          message.includes('Invalid room')
        ) {
          failSession(
            mapJoinRoomError(
              message === 'JOIN_DENIED' ? null : message
            ),
            { mapped: true }
          );

          return;
        }

        if (
          err?.name === 'NotAllowedError' ||
          err?.name === 'NotFoundError' ||
          err?.name === 'NotReadableError'
        ) {
          failSession(mapMediaAccessError(err), {
            mapped: true,
          });

          return;
        }

        if (
          message === 'JOIN_TIMEOUT' ||
          message === 'SOCKET_TIMEOUT' ||
          message === 'SOCKET_DISCONNECTED'
        ) {
          failSession(message);
          return;
        }

        failSession(mapMediaAccessError(err), {
          mapped: true,
        });
      }
    };

    initWebRTC();

    return () => {
      mounted = false;
      detachSocketHandlers();

      if (roomJoinedRef.current && socket?.connected) {
        socket.emit('leave-room', { roomId });
      }

      endCallLocally(false);
      consultationStartTimeRef.current = null;
    };
  }, [socket, roomId, user, endCallLocally]);

  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTrack =
        localStreamRef.current.getAudioTracks()[0];

      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      const videoTrack =
        localStreamRef.current.getVideoTracks()[0];

      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
      }
    }
  };

  return {
    localStream,
    remoteStream,
    isConnected,
    isMuted,
    isMicOn: !isMuted,
    isCameraOff,
    isCameraOn: !isCameraOff,
    networkQuality,
    remoteUser,
    connectionState,
    toggleMic,
    toggleCamera,
    endCall,
    consultationStartTime,
    isCallEnded,
    sessionError,
    sessionNotice,
    joinState,
  };
};

export default useWebRTC;