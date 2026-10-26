import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import api from '../services/api';
import {
  countFollowUpUpdates,
  FOLLOW_UPS_CHANGED_EVENT,
} from '../utils/followUpStatus';

const FollowUpNotificationBell = () => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    let inFlight = false;

    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const { data } = await api.get('/follow-ups/mine');
        if (active) setCount(countFollowUpUpdates(data));
      } catch {
      } finally {
        inFlight = false;
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    const timer = setInterval(load, 60_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener(FOLLOW_UPS_CHANGED_EVENT, load);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener(FOLLOW_UPS_CHANGED_EVENT, load);
    };
  }, []);

  const label = count === 0
    ? 'No follow-up updates need your attention'
    : count === 1
      ? '1 follow-up update needs your attention'
      : `${count} follow-up updates need your attention`;

  return (
    <>
      <Link
        to="/patient/dashboard#follow-up-checkins"
        className={`follow-up-bell ${count > 0 ? 'has-items' : ''}`}
        aria-label={count > 0 ? label : 'Follow-up check-ins: no updates'}
        title={count > 0 ? label : 'Follow-up check-ins'}
      >
        <Bell size={20} aria-hidden="true" />
        {count > 0 && (
          <span className="follow-up-bell-count" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </Link>
      <span className="sr-only" role="status" aria-live="polite">{label}</span>
    </>
  );
};

export default FollowUpNotificationBell;
