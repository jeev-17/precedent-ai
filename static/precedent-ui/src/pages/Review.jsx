import React, { useState } from 'react';
import { api } from '../api.js';
import { Evidence } from '../components/Analysis.jsx';
import { Confidence, Empty, ErrorBox, Icon, PageHeader, Skeleton, useAction, useLoad } from '../components/ui.jsx';

const CATEGORIES = ['Architecture', 'Security', 'Data', 'Infrastructure', 'Process', 'Product'];
const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const csv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

function Candidate({ d, onDone, go }) {
  const [f, setF] = useState({
    title: d.title, decision: d.decision, reasoning: (d.reasoning || []).join('\n'),
    alternatives: (d.alternatives_rejected || []).join(', '), technology: (d.technology || []).join(', '),
    category: d.category || 'Architecture', owner: d.owner || '',
  });
  const [busy, setBusy] = useState(false);
  const act = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(action, message) {
    setBusy(true);
    const patch = action === 'confirm' ? {
      title: f.title, decision: f.decision, reasoning: lines(f.reasoning),
      alternatives_rejected: csv(f.alternatives), technology: csv(f.technology), category: f.category, owner: f.owner,
    } : {};
    const r = await act(() => api.updateDecision({ id: d.id, action, patch }), message);
    setBusy(false);
    if (r) onDone();
  }

  return (
    <article className="card candidate">
      <div className="candidate-head">
        <span className="cite inline">{d.id}</span>
        <span className="muted">From {d.source_type} {d.source_id}</span>
        <span className="spacer" />
        <span className="muted small">Confidence</span><Confidence value={d.confidence} />
      </div>
      <Evidence d={d} />
      <div className="form-grid">
        <label className="field wide"><span>Title</span><input value={f.title} onChange={set('title')} /></label>
        <label className="field wide"><span>What was decided</span><textarea rows={3} value={f.decision} onChange={set('decision')} /></label>
        <label className="field wide"><span>Reasoning (one per line)</span><textarea rows={3} value={f.reasoning} onChange={set('reasoning')} /></label>
        <label className="field"><span>Rejected alternatives (comma separated)</span><input value={f.alternatives} onChange={set('alternatives')} /></label>
        <label className="field"><span>Technology (comma separated)</span><input value={f.technology} onChange={set('technology')} /></label>
        <label className="field"><span>Category</span>
          <select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="field"><span>Owner</span><input value={f.owner} onChange={set('owner')} placeholder="Team or person" /></label>
      </div>
      <div className="actions-bar">
        <button className="btn primary" type="button" disabled={busy || !f.title.trim() || !f.decision.trim()} onClick={() => submit('confirm', 'Decision confirmed')}>
          <Icon name="check" />Confirm decision
        </button>
        <button className="btn danger-ghost" type="button" disabled={busy} onClick={() => submit('dismiss', 'Candidate dismissed')}>
          <Icon name="x" />Dismiss
        </button>
        <button className="btn subtle" type="button" onClick={() => go('detail', d.id)}>Open full record</button>
      </div>
    </article>
  );
}

export default function Review({ go, refresh }) {
  const { data, loading, error, reload } = useLoad(() => api.listCandidates(), []);
  const done = () => { reload(); refresh(); };

  return (
    <>
      <PageHeader title="Review" subtitle="Confirm what the AI found before it becomes part of your decision memory." />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data && <Skeleton rows={4} />}
      {data && data.length === 0 && (
        <Empty icon="review" title="Nothing waiting for review"
          action={<button className="btn" type="button" onClick={() => go('import')}>Import a source</button>}>
          New decisions extracted from Confluence pages and Jira issues will appear here for you to confirm.
        </Empty>
      )}
      {data && data.length > 0 && (
        <div className="stack gap">
          {data.map((d) => <Candidate key={d.id} d={d} onDone={done} go={go} />)}
        </div>
      )}
    </>
  );
}
