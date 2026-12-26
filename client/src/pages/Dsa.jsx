import { useCallback, useState } from 'react';
import * as dsaApi from '../api/dsa';
import { useToast } from '../context/ToastContext';
import { readPref, writePref } from '../lib/storage';
import QuickLog from '../components/QuickLog';
import DsaTodayTab from '../components/DsaTodayTab';
import DsaProblemsTab from '../components/DsaProblemsTab';
import DsaInsightsTab from '../components/DsaInsightsTab';

const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'problems', label: 'Problems' },
  { id: 'insights', label: 'Insights' },
];

export default function Dsa({ quickLogRef, problemsSlot, insightsSlot }) {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState(() => readPref('dsaTab', 'today'));
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [selectedProblemId, setSelectedProblemId] = useState(null);

  const bumpRefresh = useCallback(() => {
    setRefreshSignal((n) => n + 1);
  }, []);

  function selectTab(id) {
    setActiveTab(id);
    writePref('dsaTab', id);
  }

  const handleQuickCreate = useCallback(
    async (payload) => {
      const res = await dsaApi.createProblem(payload);
      if (res?.problem) {
        addToast({ message: `Logged ${res.problem.title}` });
        bumpRefresh();
      }
      return res;
    },
    [addToast, bumpRefresh]
  );

  const handleOpenExisting = useCallback((id) => {
    setSelectedProblemId(id);
    setActiveTab('problems');
    writePref('dsaTab', 'problems');
  }, []);

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">DSA Tracker</h1>
      </header>

      <QuickLog
        inputRef={quickLogRef}
        onCreate={handleQuickCreate}
        onOpenExisting={handleOpenExisting}
      />

      <div className="dsa-tabs" role="tablist" aria-label="DSA sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="dsa-tab"
            onClick={() => selectTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {activeTab === 'today' && (
          <DsaTodayTab
            refreshSignal={refreshSignal}
            onReviewed={bumpRefresh}
            onOpenProblem={handleOpenExisting}
          />
        )}
        {activeTab === 'problems' && (
          <DsaProblemsTab
            refreshSignal={refreshSignal}
            bumpRefresh={bumpRefresh}
            selectedProblemId={selectedProblemId}
            setSelectedProblemId={setSelectedProblemId}
          />
        )}
        {activeTab === 'insights' && <DsaInsightsTab refreshSignal={refreshSignal} />}
      </div>
    </div>
  );
}
