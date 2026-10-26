import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, FileText } from 'lucide-react';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import ConsultationReportContent from '../../components/ConsultationReportContent';
import './ConsultationReportDetails.css';

const ConsultationReportDetails = () => {
  const { reportId } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingReview, setSavingReview] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get(`/consultation-reports/${encodeURIComponent(reportId)}`)
      .then(({ data }) => { if (active) setReport(data); })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Unable to load this report.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reportId]);

  const markReviewed = async () => {
    if (!report?._id || savingReview || report.reviewStatus === 'reviewed') return;
    setSavingReview(true);
    setError('');
    try {
      const { data } = await api.patch(`/consultation-reports/${report._id}/review`);
      setReport(data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update review status.');
    } finally {
      setSavingReview(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <main className="doctor-report-page">
      <Link className="doctor-report-back" to="/doctor/appointments"><ArrowLeft size={17} /> Back to appointments</Link>
      {error && <p className="doctor-report-error" role="alert">{error}</p>}
      {!report ? (
        <section className="doctor-report-empty"><FileText size={28} /><h1>Report unavailable</h1><p>This report may not be shared with your account.</p></section>
      ) : (
        <>
          <header className={`doctor-report-heading${report.isDemo ? ' demo' : ''}`}>
            <div>
              <p className="doctor-report-eyebrow">{report.isDemo ? 'DEMONSTRATION REPORT' : 'PATIENT-SHARED DOCUMENT'}</p>
              <h1>{report.isDemo ? 'Demonstration Consultation Report' : 'AI Consultation Report'}</h1>
              <p>{report.isDemo ? 'Scripted demonstration data. No AI analysis was performed. Not a diagnosis or confirmed medical finding.' : 'Patient-reported information and an AI-generated summary. Not a diagnosis or confirmed medical finding.'}</p>
            </div>
            <button type="button" className="doctor-report-review" onClick={markReviewed} disabled={savingReview || report.reviewStatus === 'reviewed'}>
              <Check size={17} /> {savingReview ? 'Saving...' : report.reviewStatus === 'reviewed' ? 'Reviewed' : 'Mark as Reviewed'}
            </button>
          </header>
          <section className="doctor-report-card"><ConsultationReportContent report={report} /></section>
        </>
      )}
    </main>
  );
};

export default ConsultationReportDetails;
