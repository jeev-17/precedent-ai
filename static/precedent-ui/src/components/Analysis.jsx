import React, { useState } from 'react';
import { CLASS, ClassBadge, Icon, StatusBadge, Tag } from './ui.jsx';
import { openUrl } from '../api.js';

export function Evidence({ d }) {
  if (d.evidence_accessible === false) {
    return (
      <div className="evidence locked">
        <Icon name="lock" /> You don't have access to the original source, so its text is hidden.
      </div>
    );
  }
  if (!d.evidence_quote && !d.source_url) return <div className="evidence muted">No source excerpt stored for this decision.</div>;
  return (
    <figure className="evidence">
      {d.evidence_quote && <blockquote>{d.evidence_quote}</blockquote>}
      <figcaption>
        <span className={d.evidence_verified ? 'verified' : 'unverified'}>
          <Icon name={d.evidence_verified ? 'check' : 'conflicts'} size={12} />
          {d.evidence_verified ? 'Quote found in source' : 'Quote not verified'}
        </span>
        <span>{d.source_type} {d.source_id}</span>
        {d.source_url && (
          <button className="link" type="button" onClick={() => openUrl(d.source_url)}>
            <Icon name="link" size={12} />Open source
          </button>
        )}
      </figcaption>
    </figure>
  );
}

function Finding({ f, onOpenDecision }) {
  const [open, setOpen] = useState(false);
  const d = f.decision;
  return (
    <article className={`finding ${CLASS[f.classification]?.tone || 'info'}`}>
      <div className="finding-top">
        <ClassBadge value={f.classification} />
        <span className="cite inline">{d.id}</span>
        <strong>{d.title}</strong>
        <StatusBadge status={d.status} />
      </div>
      <p className="finding-text">{f.explanation}</p>
      {f.next_steps?.length > 0 && (
        <ul className="steps">{f.next_steps.map((s) => <li key={s}>{s}</li>)}</ul>
      )}
      <div className="finding-actions">
        <button className="btn subtle" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Hide evidence' : 'Show evidence'}
        </button>
        {onOpenDecision && <button className="btn subtle" type="button" onClick={() => onOpenDecision(d.id)}>Open decision</button>}
      </div>
      {open && (
        <div className="finding-evidence">
          <p className="ruling-text">{d.decision}</p>
          {d.reasoning?.length > 0 && <ul className="plain">{d.reasoning.map((r) => <li key={r}>{r}</li>)}</ul>}
          {d.alternatives_rejected?.length > 0 && (
            <div className="tags">{d.alternatives_rejected.map((a) => <Tag key={a} struck>{a}</Tag>)}</div>
          )}
          <Evidence d={d} />
        </div>
      )}
    </article>
  );
}

export function Analysis({ result, onOpenDecision }) {
  const c = CLASS[result.overall] || CLASS.no_known_conflict;
  return (
    <section className="analysis" aria-live="polite">
      <div className={`verdict ${c.tone}`}>
        <span className="verdict-icon"><Icon name={c.icon} size={20} /></span>
        <div>
          <div className="verdict-label">{c.label}</div>
          <p>{result.summary}</p>
          <small>
            {result.engine === 'ai' ? 'Checked with AI against confirmed decisions.'
              : result.engine === 'heuristic' ? 'Checked with keyword matching. Connect an AI provider for deeper reasoning.'
              : 'No decisions to compare against yet.'}
          </small>
        </div>
      </div>
      {result.findings.map((f) => <Finding key={f.decision_id} f={f} onOpenDecision={onOpenDecision} />)}
    </section>
  );
}
