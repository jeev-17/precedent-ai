import React, { useCallback, useEffect, useState } from 'react';
import { view } from '@forge/bridge';
import { api } from './api.js';
import { Icon, Skeleton, ToastProvider } from './components/ui.jsx';
import Overview from './pages/Overview.jsx';
import Decisions from './pages/Decisions.jsx';
import DecisionDetail from './pages/DecisionDetail.jsx';
import Conflicts from './pages/Conflicts.jsx';
import Review from './pages/Review.jsx';
import Import from './pages/Import.jsx';
import IssuePanel from './pages/IssuePanel.jsx';

const NAV = [
  { page: 'overview', label: 'Overview', icon: 'overview' },
  { page: 'decisions', label: 'Decisions', icon: 'decisions' },
  { page: 'conflicts', label: 'Conflicts', icon: 'conflicts', count: 'conflicts' },
  { page: 'review', label: 'Review', icon: 'review', count: 'candidate' },
  { page: 'import', label: 'Import', icon: 'import' },
];

function Shell() {
  const [route, setRoute] = useState({ page: 'overview', id: null });
  const [counts, setCounts] = useState({});
  const go = useCallback((page, id = null) => { setRoute({ page, id }); window.scrollTo?.(0, 0); }, []);

  const refresh = useCallback(() => {
    api.getOverview().then((o) => setCounts(o.counts)).catch(() => {});
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const active = route.page === 'detail' ? 'decisions' : route.page;
  const props = { go, refresh };

  return (
    <div className="app">
      <nav className="nav" aria-label="Precedent">
        <div className="brand"><span className="brand-mark"><Icon name="shield" size={18} /></span>Precedent</div>
        {NAV.map((n) => (
          <button key={n.page} type="button" className={`nav-item${active === n.page ? ' on' : ''}`}
            aria-current={active === n.page ? 'page' : undefined} onClick={() => go(n.page)}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
            {n.count && counts[n.count] > 0 && <span className="count">{counts[n.count]}</span>}
          </button>
        ))}
      </nav>
      <main className="main">
        {route.page === 'overview' && <Overview {...props} />}
        {route.page === 'decisions' && <Decisions {...props} />}
        {route.page === 'detail' && <DecisionDetail {...props} id={route.id} />}
        {route.page === 'conflicts' && <Conflicts {...props} />}
        {route.page === 'review' && <Review {...props} />}
        {route.page === 'import' && <Import {...props} />}
      </main>
    </div>
  );
}

export default function App() {
  const [ctx, setCtx] = useState(null);

  useEffect(() => {
    // Adopt the host product's light/dark theme tokens.
    view.theme?.enable?.().catch(() => {});
    view.getContext().then(setCtx).catch(() => setCtx({ extension: {} }));
  }, []);

  if (!ctx) return <div className="loading-screen"><Skeleton rows={3} /></div>;

  const ext = ctx.extension || {};
  const issueKey = ext.issue?.key;
  return (
    <ToastProvider>
      {ext.type === 'jira:issuePanel' && issueKey ? <IssuePanel issueKey={issueKey} /> : <Shell />}
    </ToastProvider>
  );
}
