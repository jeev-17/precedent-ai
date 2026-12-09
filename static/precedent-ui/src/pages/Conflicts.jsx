import React, { useState } from 'react';
import { api } from '../api.js';
import { ClassBadge, Empty, ErrorBox, Icon, PageHeader, Ruling, Segmented, Skeleton, useAction, useLoad } from '../components/ui.jsx';

export default function Conflicts({ go, refresh }) {
  const [status, setStatus] = useState('open');
  const { data, loading, error, reload } = useLoad(() => api.listConflicts({ status }), [status]);
  const act = useAction();

  async function setConflict(id, next, message) {
    await act(() => api.updateConflict({ id, status: next }), message);
    reload(); refresh();
  }

  return (
    <>
      <PageHeader title="Conflicts" subtitle="Tasks that may contradict an existing decision."
        actions={<Segmented value={status} onChange={setStatus}
          options={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }, { value: 'dismissed', label: 'Dismissed' }]} />} />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data && <Skeleton rows={3} />}
      {data && data.length === 0 && (
        <Empty icon="shield" title={status === 'open' ? 'No open conflicts' : `No ${status} conflicts`}
          action={status === 'open' && <button className="btn" type="button" onClick={() => go('overview')}><Icon name="spark" />Check a task</button>}>
          {status === 'open' ? 'Conflicts appear here when a checked Jira issue contradicts or may contradict a decision.' : 'Nothing to show here yet.'}
        </Empty>
      )}
      {data && data.length > 0 && (
        <div className="stack gap">
          {data.map((c) => (
            <article key={c.id} className={`card conflict ${c.classification === 'direct_conflict' ? 'danger' : 'warning'}`}>
              <div className="conflict-head">
                <ClassBadge value={c.classification} />
                <strong>{c.issue_key}</strong>
                <span className="conflict-title">{c.issue_title}</span>
                <span className="muted small">{c.created_at}</span>
              </div>
              <p className="finding-text">{c.explanation}</p>
              {c.next_steps?.length > 0 && <ul className="steps">{c.next_steps.map((s) => <li key={s}>{s}</li>)}</ul>}
              {c.decision && <Ruling d={c.decision} compact onOpen={() => go('detail', c.decision.id)} />}
              <div className="actions-bar">
                {c.status === 'open' ? (
                  <>
                    <button className="btn primary" type="button" onClick={() => setConflict(c.id, 'resolved', 'Marked as resolved')}><Icon name="check" />Mark resolved</button>
                    <button className="btn danger-ghost" type="button" onClick={() => setConflict(c.id, 'dismissed', 'Conflict dismissed')}>Not a conflict</button>
                  </>
                ) : (
                  <button className="btn" type="button" onClick={() => setConflict(c.id, 'open', 'Conflict reopened')}>Reopen</button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
