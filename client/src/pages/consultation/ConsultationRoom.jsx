import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import useWebRTC from '../../hooks/useWebRTC';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Clock, Wifi, WifiOff, AlertTriangle, User, FileText, Save, CheckCircle, Plus, Trash2, ArrowLeft, FlaskConical } from 'lucide-react';
import api from '../../services/api';
import { combineFollowUpDateTime, suggestFollowUpDate, toDateInputValue } from '../../utils/followUpPlan';

const ConsultationRoom = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {socket} = useSocket();
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  console.log(`[WEBRTC] Rendering ConsultationRoom for room ID: ${roomId}, user: ${user?.name} (${user?.role})`);

  const {
    localStream,
    remoteStream,
    connectionState,
    networkQuality,
    toggleMic,
    toggleCamera,
    endCall,
    isMicOn,
    isCameraOn,
    remoteUser,
    isCallEnded,
    sessionError,
    sessionNotice,
    joinState,
  } = useWebRTC(socket, roomId, user);

  const [elapsedTime, setElapsedTime] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  
  // Doctor Notes State
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('09:00');
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpIntervalDays, setFollowUpIntervalDays] = useState(null);
  const [followUpWarning, setFollowUpWarning] = useState('');
  const [followUpInfo, setFollowUpInfo] = useState('');
  const [prescription, setPrescription] = useState([{ medicine: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  const [saveStatus, setSaveStatus] = useState(null);

  // Attach streams to video elements
  useEffect(() => {
    if (localVideoRef.current) {
      if (localStream) {
        console.log('[WEBRTC] Attaching local stream to video element');
        localVideoRef.current.srcObject = localStream;
      } else {
        console.log('[WEBRTC] Clearing local video element srcObject');
        localVideoRef.current.srcObject = null;
      }
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      if (remoteStream) {
        console.log('[WEBRTC] Attaching remote stream to video element');
        remoteVideoRef.current.srcObject = remoteStream;
      } else {
        console.log('[WEBRTC] Clearing remote video element srcObject');
        remoteVideoRef.current.srcObject = null;
      }
    }
  }, [remoteStream]);

  // Timer
  useEffect(() => {
    let interval;
    if (connectionState === 'connected') {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [connectionState]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleEndCall = () => {
    console.log('[WEBRTC] End Call button clicked by user');
    endCall();
  };

  const returnToDashboard = () => {
    const dashboardPath = user?.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard';
    navigate(dashboardPath);
  };

  const addMedicine = () => setPrescription([...prescription, { medicine: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  const removeMedicine = (index) => setPrescription(prescription.filter((_, i) => i !== index));
  const updateMedicine = (index, field, value) => {
    const updated = [...prescription];
    updated[index][field] = value;
    setPrescription(updated);
  };

  const [saveError, setSaveError] = useState(null);

  const saveConsultation = async () => {
    const isDemoFollowUp = followUpRequired && followUpIntervalDays === 'demo';
    let followUpDueAt;
    if (followUpRequired) {
      if (isDemoFollowUp) {
        followUpDueAt = new Date(Date.now() + 30_000).toISOString();
      } else {
        const dueDate = combineFollowUpDateTime(followUpDate, followUpTime);
        if (!dueDate || dueDate.getTime() <= Date.now()) {
          setSaveStatus('error');
          setSaveError('Select a future follow-up date and time.');
          return;
        }
        followUpDueAt = dueDate.toISOString();
      }
    }

    try {
      setSaveStatus('saving');
      setSaveError(null);
      setFollowUpWarning('');
      setFollowUpInfo('');
      const { data } = await api.post('/consultations', {
        appointmentId: roomId,
        symptoms,
        diagnosis,
        notes,
        prescription: prescription.filter(p => p.medicine),
        followUpDate: followUpDueAt
      });

      if (followUpRequired && followUpDueAt) {
        try {
          await api.post('/follow-ups', isDemoFollowUp
            ? {
              consultationId: data.consultation._id,
              demo: true,
              note: followUpNote,
            }
            : {
              consultationId: data.consultation._id,
              dueAt: followUpDueAt,
              note: followUpNote,
              intervalDays: followUpIntervalDays || undefined,
            });
          if (isDemoFollowUp) {
            setFollowUpInfo('Demo follow-up scheduled. The patient will be notified in about 30 seconds.');
          }
        } catch (followUpError) {
          const followUpMessage = followUpError.response?.data?.message
            || 'The follow-up plan could not be saved.';
          setFollowUpWarning(`Consultation saved, but the follow-up was not saved. ${followUpMessage}`);
        }
      }

      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err) {
      setSaveStatus('error');
      const msg = err.response?.data?.message || err.message || 'Failed to save consultation';
      setSaveError(msg);
      console.error('[WEBRTC] Failed to save consultation notes:', err);
    }
  };

  const isConnected = connectionState === 'connected';
  const getNetworkColor = () => {
    if (networkQuality === 'GOOD') return 'var(--success)';
    if (networkQuality === 'MODERATE') return 'var(--warning)';
    return 'var(--danger)';
  };

  if (sessionError && !isCallEnded) {
    return (
      <div style={{
        height: '100vh',
        width: '100vw',
        backgroundColor: '#111827',
        color: 'white',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'system-ui, sans-serif',
        padding: '24px',
        textAlign: 'center'
      }}>
        <div style={{
          backgroundColor: '#1F2937',
          padding: '40px',
          borderRadius: '16px',
          maxWidth: '520px',
          width: '100%',
          border: '1px solid #374151',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: '#D97706',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px auto'
          }}>
            <AlertTriangle size={32} color="white" />
          </div>
          <h2 style={{ margin: '0 0 12px 0', fontSize: '1.75rem' }}>Unable to Join Consultation</h2>
          <p style={{ color: '#9CA3AF', margin: '0 0 24px 0', fontSize: '0.95rem', lineHeight: 1.5 }}>
            {sessionError}
          </p>
          <button
            onClick={returnToDashboard}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: '#0B6E69',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              fontSize: '1rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}
          >
            <ArrowLeft size={20} /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (isCallEnded) {
    return (
      <div style={{
        height: '100vh',
        width: '100vw',
        backgroundColor: '#111827',
        color: 'white',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'system-ui, sans-serif',
        padding: '24px',
        textAlign: 'center'
      }}>
        <div style={{
          backgroundColor: '#1F2937',
          padding: '40px',
          borderRadius: '16px',
          maxWidth: '480px',
          width: '100%',
          border: '1px solid #374151',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: '#DC2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px auto'
          }}>
            <PhoneOff size={32} color="white" />
          </div>
          <h2 style={{ margin: '0 0 12px 0', fontSize: '1.75rem' }}>Consultation Ended</h2>
          <p style={{ color: '#9CA3AF', margin: '0 0 24px 0', fontSize: '0.95rem' }}>
            The WebRTC session for room <strong>{roomId}</strong> has ended.
            {elapsedTime > 0 && ` Total duration: ${formatTime(elapsedTime)}.`}
          </p>
          <button
            onClick={returnToDashboard}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: '#0B6E69',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              fontSize: '1rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}
          >
            <ArrowLeft size={20} /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .consultation-wrapper {
          display: flex;
          height: 100vh;
          width: 100vw;
          background-color: #111827;
          color: white;
          overflow: hidden;
          font-family: system-ui, sans-serif;
        }
        .main-area {
          flex: 1;
          display: flex;
          flex-direction: column;
          position: relative;
        }
        .top-bar {
          position: absolute;
          top: 0; left: 0; right: 0;
          padding: 16px 24px;
          display: flex;
          justify-content: space-between;
          background: linear-gradient(to bottom, rgba(0,0,0,0.7), transparent);
          z-index: 10;
        }
        .remote-video-container {
          flex: 1;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #1f2937;
        }
        .remote-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .local-video {
          position: absolute;
          bottom: 100px;
          right: 24px;
          width: 200px;
          height: 150px;
          background: #000;
          border-radius: 12px;
          object-fit: cover;
          box-shadow: 0 4px 12px rgba(0,0,0,0.5);
          z-index: 10;
          border: 2px solid #374151;
        }
        .controls-bar {
          position: absolute;
          bottom: 0; left: 0; right: 0;
          padding: 20px;
          display: flex;
          justify-content: center;
          gap: 16px;
          background: linear-gradient(to top, rgba(0,0,0,0.8), transparent);
          z-index: 10;
        }
        .control-btn {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          background-color: rgba(75, 85, 99, 0.8);
          color: white;
          transition: all 0.2s;
        }
        .control-btn:hover { background-color: rgba(107, 114, 128, 1); }
        .control-btn.off { background-color: #DC2626; }
        .control-btn.end-call { background-color: #DC2626; width: auto; padding: 0 24px; border-radius: 28px; font-weight: 600; gap: 8px; }
        
        .notes-panel {
          width: 400px;
          background-color: white;
          color: #111827;
          display: flex;
          flex-direction: column;
          border-left: 1px solid #E5E7EB;
          transform: translateX(0);
          transition: transform 0.3s;
        }
        .notes-panel.closed { transform: translateX(100%); display: none; }
        .notes-header {
          padding: 16px;
          border-bottom: 1px solid #E5E7EB;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .notes-content {
          padding: 16px;
          flex: 1;
          overflow-y: auto;
        }
        .form-group { margin-bottom: 16px; }
        .form-group label { display: block; margin-bottom: 4px; font-size: 0.875rem; font-weight: 500; color: #374151; }
        .form-control { width: 100%; padding: 8px 12px; border: 1px solid #D1D5DB; border-radius: 6px; font-family: inherit; box-sizing: border-box; }
        .med-row { background: #F9FAFB; padding: 12px; border-radius: 8px; margin-bottom: 12px; position: relative; border: 1px solid #E5E7EB; }
      `}</style>

      <div className="consultation-wrapper">
        <div className="main-area">
          <div className="top-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ fontWeight: 'bold', fontSize: '1.25rem', color: '#0E8A83' }}>SehatSetu</div>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem' }}>
                <Clock size={16} /> {formatTime(elapsedTime)}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              {remoteUser && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: '20px' }}>
                  <User size={16} /> {remoteUser.userName || remoteUser.name} · {remoteUser.role || 'participant'}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem' }}>
                {networkQuality === 'POOR' ? <WifiOff size={16} color="#DC2626"/> : <Wifi size={16} color={getNetworkColor()}/>}
                <span style={{ color: getNetworkColor() }}>{networkQuality}</span>
              </div>
            </div>
            {sessionNotice && isConnected && (
              <div style={{ marginTop: '8px', color: '#FBBF24', fontSize: '0.875rem' }}>{sessionNotice}</div>
            )}
          </div>

          <div className="remote-video-container">
            {!isConnected && !remoteStream && (
              <div style={{ textAlign: 'center', color: '#9CA3AF' }}>
                <div style={{ width: '64px', height: '64px', margin: '0 auto 16px auto', border: '4px solid #374151', borderTopColor: '#0B6E69', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <h2>
                  {joinState === 'joining'
                    ? 'Connecting to consultation room...'
                    : 'Waiting for participant to connect...'}
                </h2>
                {sessionNotice && (
                  <p style={{ color: '#FBBF24', maxWidth: '420px', margin: '12px auto 0' }}>{sessionNotice}</p>
                )}
              </div>
            )}
            <video ref={remoteVideoRef} className="remote-video" autoPlay playsInline />
          </div>

          <video ref={localVideoRef} className="local-video" autoPlay playsInline muted />

          <div className="controls-bar">
            <button className={`control-btn ${!isMicOn ? 'off' : ''}`} onClick={toggleMic} title={isMicOn ? "Mute Microphone" : "Unmute Microphone"}>
              {isMicOn ? <Mic size={24} /> : <MicOff size={24} />}
            </button>
            <button className={`control-btn ${!isCameraOn ? 'off' : ''}`} onClick={toggleCamera} title={isCameraOn ? "Turn Camera Off" : "Turn Camera On"}>
              {isCameraOn ? <Video size={24} /> : <VideoOff size={24} />}
            </button>
            <button className="control-btn end-call" onClick={handleEndCall}>
              <PhoneOff size={20} /> End Call
            </button>
            {user?.role === 'doctor' && (
              <button className="control-btn" onClick={() => setShowNotes(!showNotes)} style={{ background: showNotes ? '#0B6E69' : 'rgba(75, 85, 99, 0.8)' }} title="Toggle Consultation Notes">
                <FileText size={24} />
              </button>
            )}
          </div>
        </div>

        {user?.role === 'doctor' && (
          <div className={`notes-panel ${!showNotes ? 'closed' : ''}`}>
            <div className="notes-header">
              <h2 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={20} style={{ color: '#0B6E69' }} /> Consultation Notes
              </h2>
            </div>
            
            <div className="notes-content">
              <div className="form-group">
                <label>Symptoms</label>
                <textarea className="form-control" rows="3" value={symptoms} onChange={e => setSymptoms(e.target.value)} placeholder="Patient symptoms..." />
              </div>
              <div className="form-group">
                <label>Diagnosis</label>
                <textarea className="form-control" rows="2" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="Preliminary diagnosis..." />
              </div>
              
              <div style={{ margin: '24px 0 8px 0', fontWeight: '600', borderBottom: '1px solid #E5E7EB', paddingBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
                Prescription
                <button onClick={addMedicine} style={{ background: 'none', border: 'none', color: '#0B6E69', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.875rem' }}><Plus size={16}/> Add</button>
              </div>
              
              {prescription.map((med, index) => (
                <div key={index} className="med-row">
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                    <input className="form-control" placeholder="Medicine name" value={med.medicine} onChange={e => updateMedicine(index, 'medicine', e.target.value)} />
                    <input className="form-control" placeholder="Dosage (e.g. 500mg)" value={med.dosage} onChange={e => updateMedicine(index, 'dosage', e.target.value)} />
                    <input className="form-control" placeholder="Frequency (e.g. 1-0-1)" value={med.frequency} onChange={e => updateMedicine(index, 'frequency', e.target.value)} />
                    <input className="form-control" placeholder="Duration (e.g. 5 days)" value={med.duration} onChange={e => updateMedicine(index, 'duration', e.target.value)} />
                  </div>
                  <input className="form-control" placeholder="Instructions" value={med.instructions} onChange={e => updateMedicine(index, 'instructions', e.target.value)} style={{ marginBottom: '8px' }} />
                  {prescription.length > 1 && (
                    <button onClick={() => removeMedicine(index)} style={{ position: 'absolute', top: '12px', right: '12px', background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer' }}><Trash2 size={16}/></button>
                  )}
                </div>
              ))}

              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Additional Notes</label>
                <textarea className="form-control" rows="3" value={notes} onChange={e => setNotes(e.target.value)} />
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    checked={followUpRequired}
                    onChange={e => {
                      setFollowUpRequired(e.target.checked);
                      if (!e.target.checked) setFollowUpIntervalDays(null);
                    }}
                  />
                  Follow-up required
                </label>
                {followUpRequired && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>Suggest:</span>
                      {[1, 2, 3, 7].map(days => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => {
                            setFollowUpIntervalDays(days);
                            setFollowUpDate(suggestFollowUpDate(days));
                          }}
                          style={{
                            padding: '4px 8px',
                            borderRadius: '6px',
                            border: followUpIntervalDays === days ? '1px solid #0B6E69' : '1px solid #D1D5DB',
                            backgroundColor: followUpIntervalDays === days ? '#E6F4F2' : 'white',
                            color: followUpIntervalDays === days ? '#0B6E69' : '#374151',
                            cursor: 'pointer',
                          }}
                        >
                          {days} days
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setFollowUpIntervalDays('demo');
                          setFollowUpDate(toDateInputValue(new Date()));
                          setFollowUpTime(new Date(Date.now() + 30_000).toTimeString().slice(0, 5));
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: followUpIntervalDays === 'demo' ? '1px solid #D97706' : '1px dashed #D97706',
                          backgroundColor: followUpIntervalDays === 'demo' ? '#FEF3C7' : '#FFFBEB',
                          color: '#92400E',
                          cursor: 'pointer',
                        }}
                      >
                        <FlaskConical size={12} /> 30 seconds (Demo Mode)
                      </button>
                    </div>
                    {followUpIntervalDays === 'demo' && (
                      <p style={{ margin: 0, padding: '6px 8px', borderRadius: '6px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '0.8rem' }}>
                        Demo Mode: the patient receives this check-in about 30 seconds after saving. Normal follow-up timings are unchanged.
                      </p>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <input type="date" className="form-control" min={toDateInputValue(new Date())} value={followUpDate} disabled={followUpIntervalDays === 'demo'} onChange={e => setFollowUpDate(e.target.value)} />
                      <input type="time" className="form-control" value={followUpTime} disabled={followUpIntervalDays === 'demo'} onChange={e => setFollowUpTime(e.target.value)} />
                    </div>
                    <textarea className="form-control" rows="2" maxLength={500} value={followUpNote} onChange={e => setFollowUpNote(e.target.value)} placeholder="Short note or question for the patient..." />
                  </div>
                )}
              </div>

              <button 
                onClick={saveConsultation} 
                disabled={saveStatus === 'saving'}
                style={{ width: '100%', padding: '12px', backgroundColor: '#0B6E69', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '24px' }}
              >
                {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'success' ? <><CheckCircle size={18}/> Saved!</> : <><Save size={18}/> Save Consultation</>}
              </button>
              {saveStatus === 'error' && <p style={{ color: '#DC2626', fontSize: '0.875rem', textAlign: 'center', marginTop: '8px' }}>{saveError || 'Failed to save. Try again.'}</p>}
              {followUpInfo && (
                <div role="status" style={{ color: '#065F46', backgroundColor: '#ECFDF5', padding: '8px', borderRadius: '6px', fontSize: '0.8rem', marginTop: '8px' }}>
                  {followUpInfo}
                </div>
              )}
              {followUpWarning && (
                <div role="alert" style={{ color: '#B45309', backgroundColor: '#FEF3C7', padding: '8px', borderRadius: '6px', fontSize: '0.8rem', marginTop: '8px' }}>
                  <p style={{ margin: 0 }}>{followUpWarning}</p>
                  <Link to={`/consultation/details/${roomId}`} style={{ display: 'inline-block', marginTop: '6px', color: 'var(--primary)', fontWeight: 600 }}>
                    Open consultation details to retry scheduling
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <style>{`
        @keyframes spin { 100% { transform: rotate(360deg); } }
      `}</style>
    </>
  );
};

export default ConsultationRoom;
