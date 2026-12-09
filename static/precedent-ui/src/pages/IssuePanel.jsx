import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Analysis } from '../components/Analysis.jsx';
import { ErrorBox, Icon, Skeleton } from '../components/ui.jsx';

// Compact view shown inside a Jira issue. Uses the cached analysis if there is one,
// and runs a fresh check automatically the first time the panel opens on an issue.
export default function IssuePanel({ issueKey }) {
  const [result, setResult] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');

  const run = useCallback(async () => {
    setState('checking'); setError('');
    try { setResult(await api.analyzeIssue({ key: issueKey })); setState('done'); }
    catch (e) { setError(e?.message || 'The check failed.'); setState('error'); }
  }, [issueKey]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const cached = await api.getAnalysis({ key: issueKey });
        if (!live) return;
        if (cached) { setResult(cached); setState('done'); } else run();
      } catch (e) { if (live) run(); }
    })();
    return () => { live = false; };
  }, [issueKey, run]);

  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title"><Icon name="shield" />Precedent</span>
        <button className="btn subtle" type="button" onClick={run} disabled={state === 'checking'}>
          <Icon name="refresh" />{state === 'checking' ? 'Checking...' : 'Check again'}
        </button>
      </div>
      {(state === 'loading' || (state === 'checking' && !result)) && <Skeleton rows={3} />}
      {state === 'error' && <ErrorBox error={error} onRetry={run} />}
      {result && <Analysis result={result} />}
      {result?.analyzed_at && <p className="muted small">Last checked {new Date(result.analyzed_at).toLocaleString()}</p>}
    </div>
  );
}
