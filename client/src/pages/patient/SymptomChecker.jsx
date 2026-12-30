import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, FileText, HeartPulse, MessageCircle, Send, ShieldCheck, UserRound } from 'lucide-react';
import api from '../../services/api';
import { getApiErrorMessage } from '../../utils/apiError';
import { getSymptomCheckerActions } from '../../utils/symptomCheckerActions';
import {
  DEMO_MODE_LABEL,
  DEMO_REPORT_LABEL,
  DEMO_REPORT_NOTE,
  buildSymptomReportRequest,
  getDemoSymptomConversation,
  isDemoReport,
} from '../../utils/demoSymptomConversation';
import ConsultationReportContent from '../../components/ConsultationReportContent';
import './SymptomChecker.css';

const MAX_MESSAGE_LENGTH = 2000;
const MAX_PATIENT_EDITS_LENGTH = 4000;

const SymptomChecker = () => {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [consented, setConsented] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emergency, setEmergency] = useState(false);
  const [report, setReport] = useState(null);
  const [patientEdits, setPatientEdits] = useState('');
  const [savedReports, setSavedReports] = useState([]);
  const [savedReportsLoading, setSavedReportsLoading] = useState(true);
  const [savedReportsError, setSavedReportsError] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [appointments, setAppointments] = useState([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [shareConfirmed, setShareConfirmed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState('');
  const [demoMode, setDemoMode] = useState(false);
  const transcriptRef = useRef(null);
  const symptomInputRef = useRef(null);
  const sendInFlightRef = useRef(false);

  const focusSymptomInput = () => {
    symptomInputRef.current?.focus();
  };

  const loadDemoConversation = () => {
    if (loading) return;
    setMessages(getDemoSymptomConversation());
    setDemoMode(true);
    setMessage('');
    setError('');
    setEmergency(false);
    setConsented(false);
    setReport(null);
    setPatientEdits('');
    setReportError('');
    setShareSuccess('');
    setShareConfirmed(false);
    setSelectedAppointmentId('');
    setAppointments([]);
    requestAnimationFrame(() => {
      transcriptRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const exitDemoMode = () => {
    setDemoMode(false);
    setMessages([]);
    setReport(null);
    setPatientEdits('');
    setReportError('');
    setShareSuccess('');
    setShareConfirmed(false);
    setSelectedAppointmentId('');
    setAppointments([]);
  };

  useEffect(() => {
    let active = true;
    api.get('/consultation-reports/mine')
      .then(({ data }) => { if (active) setSavedReports(data || []); })
      .catch((requestError) => {
        if (active) setSavedReportsError(getApiErrorMessage(requestError, 'Saved reports could not be loaded.'));
      })
      .finally(() => { if (active) setSavedReportsLoading(false); });
    return () => { active = false; };
  }, []);

  const openSavedReport = async (reportId) => {
    setReportError('');
    setShareSuccess('');
    setDraftSaved(false);
    try {
      const { data } = await api.get(`/consultation-reports/${encodeURIComponent(reportId)}`);
      setReport(data);
      setPatientEdits(data.patientEdits || '');
      setSelectedAppointmentId('');
      setShareConfirmed(false);
      setAppointments([]);
      setAppointmentsLoading(true);
      const appointmentResponse = await api.get('/appointments');
      setAppointments(appointmentResponse.data || []);
    } catch (requestError) {
      setReportError(getApiErrorMessage(requestError, 'Unable to open this saved report.'));
    } finally {
      setAppointmentsLoading(false);
    }
  };

  const generateReport = async () => {
    if (reportLoading || loading || !messages.some((item) => item.role === 'user')) return;
    if (messages.length > 40) {
      setReportError('This conversation is longer than one report can include. Start a new symptom check to create a report.');
      return;
    }

    setReportLoading(true);
    setReportError('');
    setShareSuccess('');
    setShareConfirmed(false);
    setDraftSaved(false);
    try {
      const response = await api.post(
        '/consultation-reports',
        buildSymptomReportRequest(messages, { demo: demoMode })
      );
      setReport(response.data);
      setPatientEdits(response.data.patientEdits || '');
      setSavedReports((current) => [response.data, ...current]);
      setAppointments([]);
      setAppointmentsLoading(true);
      try {
        const appointmentsResponse = await api.get('/appointments');
        setAppointments(appointmentsResponse.data || []);
      } catch {
        setReportError('Your report is saved as a draft, but appointments could not be loaded. You can still find a doctor.');
      } finally {
        setAppointmentsLoading(false);
      }
    } catch (requestError) {
      setReportError(getApiErrorMessage(requestError, 'The report could not be generated. Your conversation is still available; please try again.'));
    } finally {
      setReportLoading(false);
    }
  };

  const shareReport = async () => {
    if (
      !report?._id
      || report.sharingStatus !== 'draft'
      || !selectedAppointmentId
      || !shareConfirmed
      || sharing
    ) return;
    const hasUnsavedEdits = patientEdits !== (report.patientEdits || '');
    setSharing(true);
    setReportError('');
    setShareSuccess('');
    try {
      const response = await api.post(`/consultation-reports/${report._id}/share`, {
        appointmentId: selectedAppointmentId,
        confirmed: true,
        ...(hasUnsavedEdits ? { patientEdits } : {}),
      });
      if (response.data?.sharingStatus !== 'shared') {
        setReportError('The server did not confirm that the report was shared. It remains a draft.');
        return;
      }
      const sharedReport = { ...response.data, patientProfile: report.patientProfile };
      const selectedAppointment = appointments.find((appointment) => appointment._id === selectedAppointmentId);
      const doctorName = selectedAppointment?.doctor?.name;
      setReport(sharedReport);
      setPatientEdits(sharedReport.patientEdits || '');
      setDraftSaved(false);
      setShareSuccess(
        doctorName
          ? `Report sent to Dr. ${doctorName}. The doctor can now view it from their appointments.`
          : 'Report sent to the doctor assigned to your appointment.'
      );
      setSavedReports((current) => current.map((saved) => saved._id === response.data._id ? sharedReport : saved));
    } catch (requestError) {
      setReportError(getApiErrorMessage(requestError, 'The report could not be shared. It remains saved as a draft.'));
    } finally {
      setSharing(false);
    }
  };

  const saveDraft = async () => {
    if (!report?._id || report.sharingStatus !== 'draft' || savingDraft) return;
    setSavingDraft(true);
    setReportError('');
    try {
      const { data } = await api.patch(`/consultation-reports/${report._id}/draft`, { patientEdits });
      const savedDraft = { ...data, patientProfile: report.patientProfile };
      setReport(savedDraft);
      setPatientEdits(savedDraft.patientEdits || '');
      setSavedReports((current) => current.map((saved) => saved._id === data._id ? savedDraft : saved));
      setDraftSaved(true);
    } catch (requestError) {
      setReportError(getApiErrorMessage(requestError, 'The draft could not be saved. It remains private; please try again.'));
    } finally {
      setSavingDraft(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = message.trim();
    if (!content || !consented || sendInFlightRef.current || loading || emergency || demoMode) return;

    const nextMessages = [...messages, { role: 'user', content }];
    const history = messages.slice(-8);
    sendInFlightRef.current = true;
    setMessages(nextMessages);
    setMessage('');
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/symptom-checker', { message: content, history });
      setMessages((current) => [...current, {
        role: 'assistant',
        content: response.data.reply,
        emergency: response.data.emergency,
      }]);
      setEmergency(Boolean(response.data.emergency));
      requestAnimationFrame(() => {
        transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight, behavior: 'smooth' });
      });
    } catch (requestError) {
      setMessages(messages);
      setMessage(content);
      const messageText = getApiErrorMessage(requestError, 'The health guide is unavailable right now. Please try again later.');
      setError(`${messageText} Your message was not sent.`);
    } finally {
      sendInFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="symptom-checker">
      <header className="symptom-header">
        <div className="symptom-title-wrap">
          <span className="symptom-mark"><HeartPulse size={22} /></span>
          <div>
            <p className="symptom-eyebrow">PATIENT TOOLS</p>
            <h1>Symptom Checker</h1>
          </div>
        </div>
        <Link className="symptom-book-link" to="/patient/doctors">
          Find a doctor <ArrowRight size={17} />
        </Link>
      </header>

      <section className="symptom-intro" aria-label="Important information">
        <div className="symptom-intro-icon"><ShieldCheck size={21} /></div>
        <div>
          <h2>General guidance, not a diagnosis</h2>
          <p>This health guide can share general information and ask follow-up questions. It cannot replace a clinician or provide a diagnosis or treatment plan.</p>
        </div>
      </section>

      <section className="symptom-chat" aria-label="Symptom checker conversation">
        <div className="symptom-chat-heading">
          <div>
            <h2><MessageCircle size={19} /> Health guide</h2>
            <p>Describe what you are experiencing in your own words.</p>
          </div>
          <div className="symptom-heading-actions">
            <button
              type="button"
              className="symptom-demo-button"
              onClick={loadDemoConversation}
              disabled={loading}
            >
              🎬 {demoMode ? 'Reload Demo Conversation' : 'Load Demo Conversation'}
            </button>
            <span className="symptom-privacy"><ShieldCheck size={15} /> Not saved to your records</span>
          </div>
        </div>

        {demoMode && (
          <div className="symptom-demo-banner" role="status">
            <div>
              <strong>{DEMO_MODE_LABEL}</strong>
              <p>These messages are pre-written for demonstration only. No AI service is called.</p>
            </div>
            <button type="button" onClick={exitDemoMode}>Exit Demo Mode</button>
          </div>
        )}

        <div className="symptom-transcript" ref={transcriptRef} aria-live="polite" aria-busy={loading}>
          {messages.length === 0 && (
            <div className="symptom-empty">
              <div className="symptom-empty-icon"><HeartPulse size={25} /></div>
              <h3>What would you like help understanding?</h3>
              <p>Share symptoms, when they began, and what seems to make them better or worse. Avoid names, contact details, or other identifying information.</p>
            </div>
          )}

          {messages.map((item, index) => {
            const isAssistantResponse = item.role === 'assistant';
            const actions = isAssistantResponse
              ? getSymptomCheckerActions(focusSymptomInput, { emergency: item.emergency })
              : [];

            return (
              <div className={`symptom-response-group ${item.role}`} key={`${item.role}-${index}`}>
                <article className={`symptom-message ${item.role}`}>
                  <span className="symptom-avatar" aria-hidden="true">
                    {item.role === 'user' ? <UserRound size={17} /> : <HeartPulse size={17} />}
                  </span>
                  <div className="symptom-bubble">
                    <span className="symptom-speaker">{item.role === 'user' ? 'You' : item.scripted ? 'Scripted demo guide' : 'Health guide'}</span>
                    <p>{item.content}</p>
                    {item.emergency && (
                      <div className="symptom-emergency"><AlertTriangle size={18} /><strong>Urgent care recommended</strong></div>
                    )}
                  </div>
                </article>
                {isAssistantResponse && (
                  <nav className="symptom-response-actions" aria-label="Next steps">
                    {actions.map((action) => action.to ? (
                      <Link
                        className={`symptom-action-button ${action.primary ? 'primary' : 'secondary'}`}
                        key={action.label}
                        to={action.to}
                      >
                        {action.label}
                      </Link>
                    ) : (
                      <button
                        className="symptom-action-button secondary"
                        key={action.label}
                        type="button"
                        onClick={action.onClick}
                        disabled={action.disabled}
                        aria-describedby={action.disabled ? 'symptom-emergency-action-note' : undefined}
                      >
                        {action.label}
                      </button>
                    ))}
                    {item.emergency && <span className="symptom-action-note" id="symptom-emergency-action-note">Further questions are unavailable during an urgent-care warning.</span>}
                  </nav>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="symptom-message assistant" role="status">
              <span className="symptom-avatar"><HeartPulse size={17} /></span>
              <div className="symptom-bubble symptom-thinking"><span className="symptom-speaker">Health guide</span><p>Thinking through your message<span className="symptom-ellipsis">...</span></p></div>
            </div>
          )}
        </div>

        {error && <p className="symptom-error" role="alert">{error}</p>}

        {emergency && (
          <div className="symptom-emergency-banner" role="alert">
            <AlertTriangle size={20} />
            <p><strong>Please seek urgent medical care now.</strong> The guide has stopped this chat because your message may describe an emergency.</p>
          </div>
        )}

        {demoMode && (
          <div className="symptom-demo-composer" role="note">
            <strong>Demo conversation loaded.</strong>
            <span>Choose “📋 Create Consultation Report” below to continue. The AI chat is paused while Demo Mode is active.</span>
          </div>
        )}

        {!demoMode && (
        <form className="symptom-composer" onSubmit={sendMessage}>
          <label className="symptom-consent">
            <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} disabled={loading} />
            <span>I understand my message will be sent to an AI service for a response. I will not include identifying details.</span>
          </label>
          <div className="symptom-input-row">
            <textarea
              ref={symptomInputRef}
              aria-label="Describe your symptoms"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="For example: I have had a sore throat since yesterday..."
              rows={3}
              disabled={!consented || loading || emergency}
            />
            <button type="submit" aria-label="Send message" title="Send message" disabled={!consented || !message.trim() || loading || emergency}>
              <Send size={19} />
            </button>
          </div>
          <div className="symptom-composer-footer">
            <span>{message.length}/{MAX_MESSAGE_LENGTH}</span>
            <Link to="/patient/doctors">Prefer a clinician? Browse doctors <ArrowRight size={14} /></Link>
          </div>
        </form>
        )}
      </section>

      {messages.some((item) => item.role === 'user') && !loading && !report && (
        <section className="symptom-report-action" aria-label="Consultation report">
          <div>
            <h2><FileText size={19} /> Consultation report</h2>
            <p>Create a patient-reviewed summary from this conversation. It is saved privately until you choose to share it.</p>
          </div>
          <button type="button" className="symptom-action-button primary" onClick={generateReport} disabled={reportLoading}>
            {reportLoading ? 'Creating report...' : demoMode ? '📋 Create Consultation Report' : 'Generate Consultation Report'}
          </button>
          {reportError && <p role="alert" className="symptom-error">{reportError}</p>}
        </section>
      )}

      {report && (
        <section className="symptom-report-preview" aria-labelledby="report-preview-title">
          <header className="symptom-report-header">
            <div>
              <p className="symptom-eyebrow">PRIVATE UNTIL YOU SHARE</p>
              <h2 id="report-preview-title">{isDemoReport(report) ? 'Demonstration report preview' : 'Consultation report preview'}</h2>
              <p>{isDemoReport(report) ? 'Review the scripted demonstration details before sending them to a doctor.' : 'Review the patient-reported details and AI-generated summary before sharing.'}</p>
            </div>
            <span className={`symptom-report-status ${report.sharingStatus}`}>{report.sharingStatus === 'shared' ? 'Shared' : 'Draft'}</span>
          </header>
          {isDemoReport(report) && (
            <div className="symptom-demo-report-banner" role="status">
              <strong>{DEMO_REPORT_LABEL}</strong>
              <p>{DEMO_REPORT_NOTE}</p>
            </div>
          )}
          <ConsultationReportContent report={report} />
          {report.sharingStatus === 'draft' && (
            <label className="symptom-patient-edits">
              <span>Patient corrections or additional notes <small>(optional; shown separately from the generated summary)</small></span>
              <textarea
                value={patientEdits}
                maxLength={MAX_PATIENT_EDITS_LENGTH}
                rows={4}
                onChange={(event) => {
                  setPatientEdits(event.target.value);
                  setDraftSaved(false);
                }}
                aria-label="Patient corrections or additional notes"
              />
              <small>{patientEdits.length}/{MAX_PATIENT_EDITS_LENGTH} characters. These notes will be shared with the report if you choose to share it.</small>
            </label>
          )}
          {!isDemoReport(report) && report.content?.summarySource === 'transcript_fallback' && (
            <p className="symptom-report-fallback-note" role="status">AI summary unavailable. This report uses a transcript-based summary and explicitly marks missing details.</p>
          )}

          {report.sharingStatus === 'draft' ? (
            <div className="symptom-share-panel">
              <h3>Send to Doctor</h3>
              <p>Sharing makes this report available to the doctor assigned to the selected appointment. It will not be sent to any other doctor.</p>
              {appointmentsLoading ? <p role="status">Loading your appointments...</p> : appointments.filter((appointment) => appointment.status !== 'cancelled' && appointment.doctor).length === 0 ? (
                <div className="symptom-no-appointments">
                  <p>You have no eligible appointments to attach. Your report is saved as a private draft.</p>
                  <button type="button" className="symptom-action-button secondary" onClick={saveDraft} disabled={savingDraft || draftSaved}>
                    {savingDraft ? 'Saving draft...' : draftSaved ? 'Draft saved' : 'Save as Draft'}
                  </button>
                  <Link className="symptom-action-button primary" to="/patient/doctors">Find Doctors</Link>
                </div>
              ) : (
                <>
                  <label className="symptom-report-field">
                    <span>Select one of your appointments</span>
                    <select value={selectedAppointmentId} onChange={(event) => { setSelectedAppointmentId(event.target.value); setShareConfirmed(false); setShareSuccess(''); }}>
                      <option value="">Choose an appointment</option>
                      {appointments.filter((appointment) => appointment.status !== 'cancelled' && appointment.doctor).map((appointment) => (
                        <option key={appointment._id} value={appointment._id}>
                          Dr. {appointment.doctor?.name || 'Assigned doctor'} · {new Date(appointment.date).toLocaleDateString()} · {appointment.status}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedAppointmentId && (
                    <label className="symptom-share-confirm">
                      <input type="checkbox" checked={shareConfirmed} onChange={(event) => setShareConfirmed(event.target.checked)} />
                      <span>I confirm sharing this report with the doctor assigned to this appointment.</span>
                    </label>
                  )}
                  <button type="button" className="symptom-action-button primary" onClick={shareReport} disabled={!selectedAppointmentId || !shareConfirmed || sharing || appointmentsLoading}>
                    {sharing ? 'Sending...' : '📤 Send to Doctor'}
                  </button>
                  <button type="button" className="symptom-action-button secondary" onClick={saveDraft} disabled={savingDraft || sharing || draftSaved}>
                    {savingDraft ? 'Saving draft...' : draftSaved ? 'Draft saved' : 'Save as Draft'}
                  </button>
                  <p className="symptom-report-save-note">The report remains a private draft until you confirm sharing.</p>
                </>
              )}
              {reportError && <p role="alert" className="symptom-error">{reportError}</p>}
            </div>
          ) : (
            <>
              <p className="symptom-report-shared-note">Shared with the doctor assigned to your appointment. Review status: {report.reviewStatus}.</p>
              {shareSuccess && <p className="symptom-share-success" role="status">{shareSuccess}</p>}
            </>
          )}
        </section>
      )}

      <section className="symptom-saved-reports" aria-label="Saved consultation reports">
        <h2>Saved consultation reports</h2>
        {savedReportsLoading ? <p role="status">Loading saved reports...</p> : savedReportsError ? (
          <p role="alert" className="symptom-error">{savedReportsError}</p>
        ) : savedReports.length === 0 ? (
          <p>No reports saved yet. Generate a report after a conversation to keep a private draft here.</p>
        ) : (
          <ul>
            {savedReports.map((saved) => (
              <li key={saved._id}>
                <span>
                  <strong>{saved.content?.chiefComplaint || 'Consultation report'}</strong>
                  {isDemoReport(saved) && <small className="symptom-demo-badge">DEMO</small>}
                  <small>{saved.createdAt ? new Date(saved.createdAt).toLocaleString() : 'Date unavailable'} · {saved.sharingStatus}</small></span>
                <button type="button" className="symptom-action-button secondary" onClick={() => openSavedReport(saved._id)}>Review</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="symptom-footnote">
        <AlertTriangle size={16} />
        <p>For severe chest pain, difficulty breathing, uncontrolled bleeding, signs of stroke, or immediate danger, contact your local emergency services now.</p>
      </footer>
    </main>
  );
};

export default SymptomChecker;