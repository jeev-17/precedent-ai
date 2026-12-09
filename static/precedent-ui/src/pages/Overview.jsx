import React from 'react';
import { api } from '../api.js';
import TaskCheck from '../components/TaskCheck.jsx';
import { ClassBadge, Empty, ErrorBox, Icon, PageHeader, Ruling, Skeleton, useAction, useLoad } from '../components/ui.jsx';

export default function Overview({ go, refresh }) {
  const { data, loading, error, reload } = useLoad(() => api.getOverview(), []);
  const act = useAction();

  async function seed() {
    await act(() => api.seedDemo(), 'Demo organization loaded');
    reload(); refresh();
  }

  if (loading && !data) return <><PageHeader title="Overview" /><Skeleton rows={4} /></>;
  if (error) return <><PageHeader title="Overview" /><ErrorBox error={error} onRetry={reload} /></>;

  const { counts, recent, conflicts, ai, empty } = data;
  const stats = [
    { label: 'Active decisions', value: counts.active, page: 'decisions' },
    { label: 'Waiting for review', value: counts.candidate, page: 'review', hot: counts.candidate > 0 },
    { label: 'Open conflicts', value: counts.conflicts, page: 'conflicts', hot: counts.conflicts > 0 },
    { label: 'Superseded', value: counts.superseded, page: 'decisions' },
  ];

  return (
    <>
      <PageHeader title="Overview" subtitle="What your team has decided, why, and where the evidence lives." />
      {!ai && (
        <div className="notice info">
          <Icon name="spark" />
          <div>AI is not connected, so Precedent uses keyword matching. Set <code>GEMINI_API_KEY</code> with
            <code> forge variables set --encrypt</code> for deeper extraction and semantic search.</div>
        </div>
      )}
      {empty ? (
        <Empty icon="decisions" title="Your decision memory is empty"
          action={(
            <div className="row">
              <button className="btn primary" type="button" onClick={seed}>Load demo organization</button>
              <button className="btn" type="button" onClick={() => go('import')}>Import from Confluence or Jira</button>
            </div>
          )}>
          Import a Confluence page or Jira issue to extract your first decisions, or load sample data to explore.
        </Empty>
      ) : (
        <>
          <div className="stats">
            {stats.map((s) => (
              <button key={s.label} type="button" className={`stat${s.hot ? ' hot' : ''}`} onClick={() => go(s.page)}>
                <span className="stat-value">{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </button>
            ))}
          </div>
          <TaskCheck onOpenDecision={(id) => go('detail', id)} onDone={() => { reload(); refresh(); }} />
          <div className="two-col">
            <section>
              <h2>Recent decisions</h2>
              <div className="stack">
                {recent.map((d) => <Ruling key={d.id} d={d} compact onOpen={() => go('detail', d.id)} />)}
              </div>
            </section>
            <section>
              <h2>Open conflicts</h2>
              {conflicts.length === 0 ? (
                <div className="muted-box"><Icon name="shield" /> No open conflicts. Check a task above to look for new ones.</div>
              ) : (
                <div className="stack">
                  {conflicts.map((c) => (
                    <button key={c.id} type="button" className="mini-card" onClick={() => go('conflicts')}>
                      <ClassBadge value={c.classification} />
                      <strong>{c.issue_key}</strong>
                      <span>{c.issue_title}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
