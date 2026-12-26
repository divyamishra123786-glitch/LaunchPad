import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, X } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import * as dsaApi from '../api/dsa';
import * as resumesApi from '../api/resumes';
import { readPref, writePref } from '../lib/storage';

const DISMISS_KEY = 'onboardingDismissed';

export default function OnboardingChecklist({ totalApplications = 0, onOpenAddModal }) {
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const [dismissed, setDismissed] = useState(() => Boolean(readPref(DISMISS_KEY, false)));
  const [hasProblems, setHasProblems] = useState(false);
  const [hasResumes, setHasResumes] = useState(false);

  useEffect(() => {
    if (dismissed) return;
    let cancelled = false;
    Promise.all([
      dsaApi.listProblems({ limit: 1, page: 1 }).catch(() => ({ total: 0 })),
      resumesApi.listResumes().catch(() => ({ items: [] })),
    ]).then(([probRes, resRes]) => {
      if (cancelled) return;
      setHasProblems((probRes?.total || 0) > 0);
      setHasResumes(Array.isArray(resRes?.items) && resRes.items.length > 0);
    });
    return () => {
      cancelled = true;
    };
  }, [dismissed]);

  if (dismissed) return null;

  const hasApplications = totalApplications > 0;
  const hasGoals =
    (user?.goals?.weeklyApplications || 0) > 0 || (user?.goals?.weeklyProblems || 0) > 0;

  const steps = [
    {
      id: 'app',
      done: hasApplications,
      label: 'Add your first application',
      action: onOpenAddModal ? (
        <button type="button" className="btn btn-sm" onClick={onOpenAddModal}>
          Add
        </button>
      ) : (
        <Link to="/" className="btn btn-sm">Open Board</Link>
      ),
    },
    {
      id: 'dsa',
      done: hasProblems,
      label: 'Log a DSA problem',
      action: <Link to="/dsa" className="btn btn-sm">Go to DSA</Link>,
    },
    {
      id: 'resume',
      done: hasResumes,
      label: 'Add a resume version',
      action: <Link to="/resumes" className="btn btn-sm">Go to Resumes</Link>,
    },
    {
      id: 'goals',
      done: hasGoals,
      label: 'Set weekly goals',
      action: <Link to="/settings" className="btn btn-sm">Go to Settings</Link>,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  const handleDismiss = () => {
    setDismissed(true);
    writePref(DISMISS_KEY, true);
  };

  return (
    <section
      aria-labelledby="onboarding-heading"
      style={{
        marginBottom: '24px',
        padding: '16px 18px',
        border: '1px solid var(--rule-strong)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        <div>
          <h2 id="onboarding-heading" style={{ margin: 0, fontSize: '1.05rem' }}>
            Getting started
          </h2>
          <p className="muted mono" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
            {completedCount} of {steps.length} complete
          </p>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Dismiss getting started checklist"
          title="Dismiss"
          onClick={handleDismiss}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <ul
        style={{
          listStyle: 'none',
          padding: 0,
          margin: '12px 0 0',
          display: 'grid',
          gap: '8px',
        }}
      >
        {steps.map((step) => (
          <li
            key={step.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              paddingTop: '8px',
              borderTop: '1px solid var(--rule)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {step.done ? (
                <CheckCircle2 size={16} aria-hidden="true" />
              ) : (
                <Circle size={16} aria-hidden="true" />
              )}
              <span style={{ textDecoration: step.done ? 'line-through' : 'none', opacity: step.done ? 0.65 : 1 }}>
                {step.label}
              </span>
            </span>
            {!step.done && step.action}
          </li>
        ))}
      </ul>
    </section>
  );
}
