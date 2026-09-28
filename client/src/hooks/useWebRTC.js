import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';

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

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteSocketIdRef = useRef(null);
  const statsIntervalRef = useRef(null);

  const endCallLocally = useCallback((markCallEnded = false) => {
    console.log(`[WEBRTC] Cleaning up local WebRTC session for room: ${roomId} (markCallEnded: ${markCallEnded})`);
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }

    if (pcRef.current) {
      console.log('[WEBRTC] Closing RTCPeerConnection');
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      console.log('[WEBRTC] Stopping local media tracks');
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    setLocalStream(null);
    setRemoteStream(null);
    setIsConnected(false);
    setConnectionState('closed');
    
    if (markCallEnded) {
      setIsCallEnded(true);
    }
  }, [roomId]);

  const endCall = useCallback(() => {
    console.log(`[WEBRTC] Ending call manually for room: ${roomId}`);
    if (socket) {
      socket.emit('call-ended', { roomId });
    }
    endCallLocally(true);
  }, [socket, roomId, endCallLocally]);

  useEffect(() => {
    if (!socket || !roomId || !user) return;

    let mounted = true;
    console.log(`[WEBRTC] Initializing WebRTC consultation/room ID: ${roomId} for user: ${user.name} (${user.role})`);

    const initWebRTC = async () => {
      try {
        let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
        try {
          const iceResponse = await api.get('/ice-config');
          if (iceResponse.data?.iceServers?.length) {
            iceServers = iceResponse.data.iceServers;
          }
        } catch (e) {
          console.warn('[WEBRTC] Could not fetch ICE config, falling back to public STUN');
        }

        console.log('[WEBRTC] Requesting user media (camera/microphone)...');
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        
        if (!mounted) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        console.log('[WEBRTC] Local media stream acquired successfully');

        console.log('[WEBRTC] Creating peer connection with ICE servers:', iceServers);
        const pc = new RTCPeerConnection({ iceServers });
        pcRef.current = pc;

        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        pc.ontrack = (event) => {
          console.log('[WEBRTC] Remote stream received:', event.streams[0]);
          if (mounted && event.streams && event.streams[0]) {
            setRemoteStream(event.streams[0]);
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            console.log('[WEBRTC] Sending ICE candidate to peer:', remoteSocketIdRef.current);
            socket.emit('ice-candidate', { 
              roomId, 
              candidate: event.candidate, 
              to: remoteSocketIdRef.current 
            });
          }
        };

        pc.onconnectionstatechange = () => {
          console.log('[WEBRTC] Peer connection state changed to:', pc.connectionState);
          if (mounted) {
            setConnectionState(pc.connectionState);
            setIsConnected(pc.connectionState === 'connected');
            if (pc.connectionState === 'connected' && !consultationStartTime) {
              setConsultationStartTime(new Date());
            }
          }
        };

        console.log(`[WEBRTC] Socket connected (${socket.id}). Joining room: ${roomId}`);
        socket.emit('join-room', { 
          roomId, 
          userId: user._id, 
          userName: user.name, 
          role: user.role 
        });

        const handleUserJoined = async (joinedUser) => {
          console.log('[WEBRTC] Remote user joined room:', joinedUser);
          if (mounted && pcRef.current) {
            remoteSocketIdRef.current = joinedUser.socketId;
            setRemoteUser(joinedUser);
            try {
              console.log('[WEBRTC] Creating SDP offer for peer');
              const offer = await pcRef.current.createOffer();
              await pcRef.current.setLocalDescription(offer);
              console.log('[WEBRTC] Sending offer to socket:', joinedUser.socketId);
              socket.emit('offer', { 
                roomId, 
                offer, 
                to: joinedUser.socketId, 
                user: { _id: user._id, name: user.name, role: user.role } 
              });
            } catch (err) {
              console.error('[WEBRTC] Error creating offer:', err);
            }
          }
        };

        const handleOffer = async (data) => {
          console.log('[WEBRTC] Received offer from socket:', data.from);
          if (mounted && pcRef.current) {
            remoteSocketIdRef.current = data.from;
            if (data.user) setRemoteUser(data.user);
            try {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.offer));
              console.log('[WEBRTC] Creating SDP answer for peer');
              const answer = await pcRef.current.createAnswer();
              await pcRef.current.setLocalDescription(answer);
              console.log('[WEBRTC] Sending answer to socket:', data.from);
              socket.emit('answer', { 
                roomId, 
                answer, 
                to: data.from 
              });
            } catch (err) {
              console.error('[WEBRTC] Error handling offer:', err);
            }
          }
        };

        const handleAnswer = async (data) => {
          console.log('[WEBRTC] Received answer from socket:', data.from);
          if (mounted && pcRef.current) {
            try {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
              console.log('[WEBRTC] Remote description set successfully from answer');
            } catch (err) {
              console.error('[WEBRTC] Error handling answer:', err);
            }
          }
        };

        const handleIceCandidate = async (data) => {
          console.log('[WEBRTC] Received ICE candidate from socket:', data.from);
          if (mounted && pcRef.current) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate));
            } catch (err) {
              console.error('[WEBRTC] Error adding ICE candidate:', err);
            }
          }
        };

        const handleUserLeft = () => {
          console.log('[WEBRTC] Remote participant left the call');
          if (mounted) {
            setRemoteStream(null);
            setRemoteUser(null);
            setIsConnected(false);
            setConnectionState('disconnected');
          }
        };

        const handleCallEnded = () => {
          console.log('[WEBRTC] Received call-ended signal from remote participant');
          if (mounted) {
            endCallLocally(true);
          }
        };

        socket.on('user-joined', handleUserJoined);
        socket.on('offer', handleOffer);
        socket.on('answer', handleAnswer);
        socket.on('ice-candidate', handleIceCandidate);
        socket.on('user-left', handleUserLeft);
        socket.on('call-ended', handleCallEnded);

        // Network stats interval
        statsIntervalRef.current = setInterval(async () => {
          if (pcRef.current && pcRef.current.connectionState === 'connected') {
            try {
              const stats = await pcRef.current.getStats();
              let rtt = 0;
              let packetLoss = 0;
              let hasCandidatePair = false;

              stats.forEach((report) => {
                if (report.type === 'candidate-pair' && report.state === 'succeeded') {
                  hasCandidatePair = true;
                  rtt = (report.currentRoundTripTime || 0) * 1000;
                  const requestsSent = report.requestsSent || 0;
                  const responsesReceived = report.responsesReceived || 0;
                  if (requestsSent > 0) {
                    packetLoss = ((requestsSent - responsesReceived) / requestsSent) * 100;
                  }
                }
              });

              if (mounted && hasCandidatePair) {
                if (rtt < 150 && packetLoss < 2) {
                  setNetworkQuality('GOOD');
                } else if (rtt < 300 && packetLoss < 5) {
                  setNetworkQuality('MODERATE');
                } else {
                  setNetworkQuality('POOR');
                }
              }
            } catch (e) {
              // ignore stats errors
            }
          }
        }, 3000);

      } catch (err) {
        console.error('[WEBRTC] Error initializing WebRTC:', err);
      }
    };

    initWebRTC();

    return () => {
      mounted = false;
      if (socket) {
        socket.off('user-joined');
        socket.off('offer');
        socket.off('answer');
        socket.off('ice-candidate');
        socket.off('user-left');
        socket.off('call-ended');
      }
      endCallLocally(false);
    };
  }, [socket, roomId, user, endCallLocally]);

  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
        console.log(`[WEBRTC] Microphone ${audioTrack.enabled ? 'unmuted' : 'muted'}`);
      }
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
        console.log(`[WEBRTC] Camera ${videoTrack.enabled ? 'enabled' : 'disabled'}`);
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
    isCallEnded
  };
};

export default useWebRTC;
