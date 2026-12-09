import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, ErrorBox, Icon, PageHeader, Ruling, Segmented, Skeleton, useLoad } from '../components/ui.jsx';

export default function Decisions({ go }) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('active');
  const [category, setCategory] = useState('');
  const [technology, setTechnology] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 350);
    return () => clearTimeout(t);
  }, [query]);

  const { data, loading, error, reload } = useLoad(
    () => api.searchDecisions({ query: debounced, status, category, technology }),
    [debounced, status, category, technology],
  );

  const chip = (value, current, set) => (
    <button key={value} type="button" className={`chip${current === value ? ' on' : ''}`} onClick={() => set(current === value ? '' : value)}>
      {value}
    </button>
  );

  return (
    <>
      <PageHeader title="Decisions" subtitle="Search everything your organization has decided." />
      <div className="toolbar">
        <label className="search">
          <Icon name="search" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search decisions"
            placeholder="Why did we reject Redis? Anything about payment security..." />
          {data?.semantic && <span className="hint"><Icon name="spark" size={12} />Semantic</span>}
        </label>
        <Segmented value={status} onChange={setStatus}
          options={[{ value: 'active', label: 'Active' }, { value: 'superseded', label: 'Superseded' }, { value: 'all', label: 'All' }]} />
      </div>
      {data && (data.facets.categories.length > 0 || data.facets.technologies.length > 0) && (
        <div className="filters">
          <div className="chips" aria-label="Category">{data.facets.categories.map((c) => chip(c.name, category, setCategory))}</div>
          <div className="chips" aria-label="Technology">{data.facets.technologies.map((t) => chip(t.name, technology, setTechnology))}</div>
        </div>
      )}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data && <Skeleton rows={4} />}
      {data && (data.results.length === 0 ? (
        <Empty icon="search" title="No decisions match">
          Try fewer words, clear a filter, or import more sources.
        </Empty>
      ) : (
        <div className={`stack${loading ? ' dim' : ''}`}>
          {data.results.map((d) => <Ruling key={d.id} d={d} compact onOpen={() => go('detail', d.id)} />)}
        </div>
      ))}
    </>
  );
}
