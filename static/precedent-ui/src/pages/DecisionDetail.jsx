import React from 'react';
import { api } from '../api.js';
import { Evidence } from '../components/Analysis.jsx';
import { ClassBadge, Confidence, ErrorBox, Icon, Skeleton, StatusBadge, Tag, useAction, useLoad } from '../components/ui.jsx';

export default function DecisionDetail({ id, go, refresh }) {
  const { data, loading, error, reload } = useLoad(() => api.getDecision({ id }), [id]);
  const act = useAction();

  const back = <button className="btn subtle back" type="button" onClick={() => go('decisions')}><Icon name="back" />Decisions</button>;
  if (loading && !data) return <>{back}<Skeleton rows={5} /></>;
  if (error) return <>{back}<ErrorBox error={error} onRetry={reload} /></>;

  const { decision: d, successor, conflicts } = data;

  async function change(action, message) {
    await act(() => api.updateDecision({ id: d.id, action }), message);
    reload(); refresh();
  }

  return (
    <>
      {back}
      <header className={`detail-head ${d.status}`}>
        <span className="cite big">{d.id}</span>
        <h1>{d.title}</h1>
        <div className="ruling-meta">
          <StatusBadge status={d.status} />
          {d.category && <span>{d.category}</span>}
          {d.owner && <span>Owner: {d.owner}</span>}
          <span>Recorded {d.created_at}</span>
          <Confidence value={d.confidence} />
        </div>
      </header>

      {d.status === 'superseded' && (
        <div className="notice neutral">
          This decision no longer applies.
          {successor && <> It was replaced by <button className="link" type="button" onClick={() => go('detail', successor.id)}>{successor.id}: {successor.title}</button>.</>}
        </div>
      )}

      <blockquote className="statement">{d.decision}</blockquote>

      <div className="detail-grid">
        <section>
          <h2>Why we decided this</h2>
          {d.reasoning?.length ? <ul className="plain">{d.reasoning.map((r) => <li key={r}>{r}</li>)}</ul>
            : <p className="muted">No reasoning was recorded.</p>}
          {d.alternatives_rejected?.length > 0 && (
            <>
              <h2>Rejected alternatives</h2>
              <div className="tags">{d.alternatives_rejected.map((a) => <Tag key={a} struck>{a}</Tag>)}</div>
            </>
          )}
          {d.technology?.length > 0 && (
            <>
              <h2>Technology</h2>
              <div className="tags">{d.technology.map((t) => <Tag key={t}>{t}</Tag>)}</div>
            </>
          )}
        </section>
        <section>
          <h2>Evidence</h2>
          <Evidence d={d} />
          {conflicts.length > 0 && (
            <>
              <h2>Tasks flagged against this decision</h2>
              <div className="stack">
                {conflicts.map((c) => (
                  <button key={c.id} type="button" className="mini-card" onClick={() => go('conflicts')}>
                    <ClassBadge value={c.classification} /><strong>{c.issue_key}</strong><span>{c.issue_title}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <h2>History</h2>
      <ol className="timeline">
        {(d.history || []).slice().reverse().map((h, i) => (
          <li key={`${h.at}-${i}`}><time>{h.at}</time><span>{h.note}</span></li>
        ))}
      </ol>

      <div className="actions-bar">
        {d.status === 'active' && <button className="btn" type="button" onClick={() => change('supersede', 'Marked as superseded')}>Mark as superseded</button>}
        {(d.status === 'superseded' || d.status === 'dismissed') && <button className="btn" type="button" onClick={() => change('reactivate', 'Decision reactivated')}>Reactivate</button>}
        {d.status === 'candidate' && <button className="btn primary" type="button" onClick={() => go('review')}>Review this decision</button>}
        {d.status !== 'dismissed' && <button className="btn danger-ghost" type="button" onClick={() => change('dismiss', 'Decision dismissed')}>Dismiss</button>}
      </div>
    </>
  );
}
