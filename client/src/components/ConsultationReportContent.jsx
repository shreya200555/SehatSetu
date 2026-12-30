import React from 'react';
import { getConsultationReportView } from '../utils/consultationReportView';
import { DEMO_REPORT_LABEL, DEMO_REPORT_NOTE } from '../utils/demoSymptomConversation';
import './ConsultationReportContent.css';

function ReportField({ title, value }) {
  return (
    <section className="consultation-report-field">
      <h3>{title}</h3>
      {Array.isArray(value) ? (
        value.length ? <ul>{value.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul> : <p>Not provided</p>
      ) : <p>{value || 'Not provided'}</p>}
    </section>
  );
}

const ConsultationReportContent = ({ report }) => {
  const view = getConsultationReportView(report);
  const isDemo = Boolean(report?.isDemo);
  const transcript = isDemo && Array.isArray(report.transcript) ? report.transcript : [];

  return (
    <div className="consultation-report-content">
      {isDemo && (
        <div className="consultation-report-demo-banner" role="status">
          <strong>{DEMO_REPORT_LABEL}</strong>
          <p>{DEMO_REPORT_NOTE}</p>
        </div>
      )}
      <dl className="consultation-report-metadata">
        {isDemo && <div><dt>Report type</dt><dd>Demonstration — no AI analysis</dd></div>}
        {view.metadata.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
      </dl>

      <ReportField title={view.sections[0].title} value={view.sections[0].value} />
      <ReportField title={view.sections[1].title} value={view.sections[1].value} />
      <div className="consultation-report-grid">
        {view.sections.slice(2, 5).map((section) => <ReportField key={section.title} title={section.title} value={section.value} />)}
      </div>
      {view.sections.slice(5).map((section) => <ReportField key={section.title} title={section.title} value={section.value} />)}
      {transcript.length > 0 && (
        <section className="consultation-report-transcript">
          <h3>Demonstration conversation transcript</h3>
          <ol>
            {transcript.map((message, index) => (
              <li key={`${message.role}-${index}`}>
                <strong>{message.role === 'user' ? 'Patient (scripted)' : 'Scripted demo guide'}</strong>
                <p>{message.content}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {report?.patientEdits && (
        <section className="consultation-report-patient-edits" aria-label="Patient-authored corrections and notes">
          <strong>Patient-authored corrections and notes</strong>
          <p>{report.patientEdits}</p>
        </section>
      )}
      <p className="consultation-report-disclaimer">
        {isDemo
          ? DEMO_REPORT_NOTE
          : 'This report is a summary of patient-provided information and an AI-generated conversation summary. It is not a diagnosis, prescription, or confirmed medical finding.'}
      </p>
    </div>
  );
};

export default ConsultationReportContent;