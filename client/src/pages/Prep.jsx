import { useCallback, useState } from 'react';
import { readPref, writePref } from '../lib/storage';
import PrepPracticeTab from '../components/PrepPracticeTab';
import PrepQuestionsTab from '../components/PrepQuestionsTab';
import PrepStoriesTab from '../components/PrepStoriesTab';
import PrepMockTab from '../components/PrepMockTab';

const TABS = [
  { id: 'practice', label: 'Practice' },
  { id: 'questions', label: 'Questions' },
  { id: 'stories', label: 'Stories' },
  { id: 'mock', label: 'Mock' },
];

export default function Prep({ questionsSlot, storiesSlot, mockSlot }) {
  const [activeTab, setActiveTab] = useState(() => readPref('prepTab', 'practice'));
  const [bankRefreshSignal, setBankRefreshSignal] = useState(0);
  const [practiceRefreshSignal, setPracticeRefreshSignal] = useState(0);

  function selectTab(id) {
    setActiveTab(id);
    writePref('prepTab', id);
  }

  const bumpFromPractice = useCallback(() => {
    setBankRefreshSignal((n) => n + 1);
  }, []);

  const bumpAll = useCallback(() => {
    setBankRefreshSignal((n) => n + 1);
    setPracticeRefreshSignal((n) => n + 1);
  }, []);

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">Interview Prep</h1>
      </header>

      <div className="dsa-tabs" role="tablist" aria-label="Prep sections">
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
        {activeTab === 'practice' && (
          <PrepPracticeTab
            refreshSignal={practiceRefreshSignal}
            onReviewed={bumpFromPractice}
          />
        )}
        {activeTab === 'questions' && (
          <PrepQuestionsTab refreshSignal={bankRefreshSignal} bumpAll={bumpAll} />
        )}
        {activeTab === 'stories' && <PrepStoriesTab />}
        {activeTab === 'mock' && <PrepMockTab />}
      </div>
    </div>
  );
}
