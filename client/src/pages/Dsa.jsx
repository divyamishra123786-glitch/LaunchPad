import { useState } from 'react';
import { readPref, writePref } from '../lib/storage';

const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'problems', label: 'Problems' },
  { id: 'insights', label: 'Insights' },
];

export default function Dsa({
  quickLogSlot,
  todaySlot,
  problemsSlot,
  insightsSlot,
}) {
  const [activeTab, setActiveTab] = useState(() => readPref('dsaTab', 'today'));

  function selectTab(id) {
    setActiveTab(id);
    writePref('dsaTab', id);
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">DSA Tracker</h1>
      </header>

      {quickLogSlot}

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
        {activeTab === 'today' && todaySlot}
        {activeTab === 'problems' && problemsSlot}
        {activeTab === 'insights' && insightsSlot}
      </div>
    </div>
  );
}
