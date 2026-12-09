import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const PATHS = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z',
  decisions: 'M4 6h16 M4 12h16 M4 18h10',
  conflicts: 'M12 3l10 18H2z M12 10v5 M12 18v.01',
  review: 'M22 12h-6l-2 3h-4l-2-3H2 M5.5 5h13l3.5 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  import: 'M12 3v12 M7 10l5 5 5-5 M4 21h16',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M21 21l-5-5',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12 M18 6L6 18',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  back: 'M15 5l-7 7 7 7',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
  spark: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7',
  lock: 'M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3',
  chevron: 'M9 6l6 6-6 6',
};

export const Icon = ({ name, size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

export const STATUS = {
  active: 'Active', candidate: 'Needs review', superseded: 'Superseded', dismissed: 'Dismissed',
};
export const CLASS = {
  direct_conflict: { label: 'Direct conflict', tone: 'danger', icon: 'conflicts' },
  potential_conflict: { label: 'Potential conflict', tone: 'warning', icon: 'conflicts' },
  related_decision: { label: 'Related decision', tone: 'info', icon: 'decisions' },
  no_known_conflict: { label: 'No known conflict', tone: 'success', icon: 'shield' },
};
const STATUS_TONE = { active: 'success', candidate: 'warning', superseded: 'neutral', dismissed: 'neutral' };

export const StatusBadge = ({ status }) => <span className={`badge ${STATUS_TONE[status] || 'neutral'}`}>{STATUS[status] || status}</span>;
export const ClassBadge = ({ value }) => {
  const c = CLASS[value] || CLASS.related_decision;
  return <span className={`badge ${c.tone}`}><Icon name={c.icon} size={12} />{c.label}</span>;
};
export const Tag = ({ children, struck }) => <span className={`tag${struck ? ' struck' : ''}`}>{children}</span>;

export const Confidence = ({ value = 0 }) => {
  const pct = Math.round(value * 100);
  const tone = pct >= 80 ? 'success' : pct >= 55 ? 'warning' : 'danger';
  return (
    <span className="confidence" title={`Extraction confidence ${pct}%`}>
      <span className="meter"><span className={`fill ${tone}`} style={{ width: `${pct}%` }} /></span>
      <span className="confidence-num">{pct}%</span>
    </span>
  );
};

// The signature element: a decision typeset like a cited ruling.
export function Ruling({ d, onOpen, compact }) {
  const Wrapper = onOpen ? 'button' : 'div';
  return (
    <Wrapper className={`ruling ${d.status}${onOpen ? ' clickable' : ''}`} onClick={onOpen} type={onOpen ? 'button' : undefined}>
      <span className="cite">{d.id}</span>
      <span className="ruling-body">
        <span className="ruling-title">{d.title}</span>
        <span className={`ruling-text${compact ? ' clamp' : ''}`}>{d.decision}</span>
        <span className="ruling-meta">
          <StatusBadge status={d.status} />
          {d.category && <span>{d.category}</span>}
          {d.owner && <span>{d.owner}</span>}
          {d.created_at && <span>{d.created_at}</span>}
        </span>
      </span>
      {onOpen && <span className="ruling-go"><Icon name="chevron" /></span>}
    </Wrapper>
  );
}

export const PageHeader = ({ title, subtitle, actions }) => (
  <header className="page-header">
    <div><h1>{title}</h1>{subtitle && <p className="subtitle">{subtitle}</p>}</div>
    {actions && <div className="header-actions">{actions}</div>}
  </header>
);

export const Empty = ({ icon = 'decisions', title, children, action }) => (
  <div className="empty">
    <div className="empty-icon"><Icon name={icon} size={22} /></div>
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>
);

export const Skeleton = ({ rows = 3 }) => (
  <div className="skeleton" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => <div key={i} className="sk-row" style={{ width: `${92 - i * 11}%` }} />)}
  </div>
);

export const Segmented = ({ value, options, onChange }) => (
  <div className="segmented" role="tablist">
    {options.map((o) => (
      <button key={o.value} role="tab" aria-selected={value === o.value}
        className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)} type="button">{o.label}</button>
    ))}
  </div>
);

// ---------- data loading ----------
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try { setState({ data: await fn(), loading: false, error: null }); }
    catch (e) { setState({ data: null, loading: false, error: e?.message || String(e) }); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
}

export const ErrorBox = ({ error, onRetry }) => (
  <div className="notice danger" role="alert">
    <div><strong>Something went wrong.</strong> {error}</div>
    {onRetry && <button className="btn" onClick={onRetry} type="button"><Icon name="refresh" />Try again</button>}
  </div>
);

// ---------- toasts ----------
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x, { id, message, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.message}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

// Run an async action with a toast on success/failure.
export function useAction() {
  const toast = useToast();
  return useCallback(async (fn, okMessage) => {
    try { const r = await fn(); if (okMessage) toast(okMessage); return r; }
    catch (e) { toast(e?.message || 'That did not work. Try again.', 'danger'); return undefined; }
  }, [toast]);
}
