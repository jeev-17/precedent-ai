import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, ErrorBox, Icon, PageHeader, Segmented, Skeleton, useAction, useLoad } from '../components/ui.jsx';

export default function Import({ go, refresh }) {
  const [tab, setTab] = useState('Confluence');
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [result, setResult] = useState(null);
  const act = useAction();

  useEffect(() => {
    const t = setTimeout(() => setQ(query), 400);
    return () => clearTimeout(t);
  }, [query]);

  const { data, loading, error, reload } = useLoad(
    () => (tab === 'Confluence' ? api.listPages({ query: q }) : api.listIssues({ query: q })),
    [tab, q],
  );

  async function extract(id) {
    setBusyId(id); setResult(null);
    const r = await act(() => api.importSource({ type: tab, id }));
    setBusyId(null);
    if (r) { setResult(r); refresh(); }
  }

  return (
    <>
      <PageHeader title="Import" subtitle="Choose the sources Precedent should read. Nothing is imported automatically." />
      <div className="toolbar">
        <Segmented value={tab} onChange={(t) => { setTab(t); setQuery(''); setQ(''); setResult(null); }}
          options={[{ value: 'Confluence', label: 'Confluence pages' }, { value: 'Jira', label: 'Jira issues' }]} />
        <label className="search">
          <Icon name="search" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label={`Search ${tab}`}
            placeholder={tab === 'Confluence' ? 'Search pages by title' : 'Search issues by text'} />
        </label>
      </div>

      {result && (
        <div className={`notice ${result.added > 0 ? 'success' : 'neutral'}`}>
          <div>
            <strong>{result.source.title}</strong>: found {result.found}, added {result.added} for review
            {result.skipped > 0 && `, skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}`}.
            {result.engine === 'heuristic' && ' Used keyword matching because no AI provider is connected.'}
          </div>
          {result.added > 0 && <button className="btn" type="button" onClick={() => go('review')}>Go to review</button>}
        </div>
      )}

      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data && <Skeleton rows={5} />}
      {data && data.length === 0 && (
        <Empty icon="import" title={`No ${tab === 'Confluence' ? 'pages' : 'issues'} found`}>
          Try a different search, or check that you have access to the content in {tab}.
        </Empty>
      )}
      {data && data.length > 0 && (
        <ul className={`source-list${loading ? ' dim' : ''}`}>
          {data.map((s) => (
            <li key={s.id}>
              <div className="source-main">
                <strong>{s.title}</strong>
                <span className="muted small">
                  {tab === 'Jira' ? `${s.id}${s.status ? ` · ${s.status}` : ''}` : `${s.space || 'Confluence'}${s.updated ? ` · updated ${s.updated.slice(0, 10)}` : ''}`}
                </span>
              </div>
              <button className="btn" type="button" disabled={busyId !== null} onClick={() => extract(s.id)}>
                <Icon name="spark" />{busyId === s.id ? 'Reading...' : 'Extract decisions'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
