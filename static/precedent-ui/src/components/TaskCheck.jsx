import React, { useState } from 'react';
import { api } from '../api.js';
import { Analysis } from './Analysis.jsx';
import { Icon, Segmented, useAction } from './ui.jsx';

export default function TaskCheck({ onOpenDecision, onDone }) {
  const [mode, setMode] = useState('text');
  const [key, setKey] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const act = useAction();

  const ready = mode === 'issue' ? key.trim().length > 2 : title.trim().length > 3;

  async function run(e) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    const r = await act(() => (mode === 'issue'
      ? api.analyzeIssue({ key: key.trim().toUpperCase() })
      : api.analyzeText({ title, description: desc })));
    setBusy(false);
    if (r) { setResult(r); onDone?.(); }
  }

  return (
    <section className="check card">
      <div className="check-head">
        <div>
          <h2>Check a task before you build it</h2>
          <p className="subtitle">Compare new work with what your organization has already decided.</p>
        </div>
        <Segmented value={mode} onChange={(m) => { setMode(m); setResult(null); }}
          options={[{ value: 'text', label: 'Describe a task' }, { value: 'issue', label: 'Jira issue' }]} />
      </div>
      <form onSubmit={run} className="check-form">
        {mode === 'issue' ? (
          <label className="field">
            <span>Issue key</span>
            <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="PAY-142" autoComplete="off" />
          </label>
        ) : (
          <>
            <label className="field">
              <span>Task title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Implement Redis caching for payment sessions" />
            </label>
            <label className="field">
              <span>Details (optional)</span>
              <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)}
                placeholder="What will change, and which technologies are involved?" />
            </label>
          </>
        )}
        <div>
          <button className="btn primary" type="submit" disabled={!ready || busy}>
            <Icon name="spark" />{busy ? 'Checking...' : 'Check against decisions'}
          </button>
        </div>
      </form>
      {result && <Analysis result={result} onOpenDecision={onOpenDecision} />}
    </section>
  );
}
