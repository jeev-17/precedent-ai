// Resolver entry point. Every function the React UI calls (api.<name>) is defined here.
import Resolver from '@forge/resolver';
import * as store from './storage/store.js';
import * as atl from './services/atlassian.service.js';
import { aiEnabled, embedOne } from './services/ai.service.js';
import { extractDecisions } from './intelligence/decision-extractor.js';
import { analyzeTask } from './intelligence/conflict-detector.js';
import { rankDecisions } from './intelligence/retrieval.js';
import { SEED } from './seed.js';

const resolver = new Resolver();
const today = () => new Date().toISOString().slice(0, 10);
const newest = (a, b) => (b.created_at || '').localeCompare(a.created_at || '');
const addHistory = (d, text) => { d.history = [...(d.history || []), { at: today(), note: text }]; };

// Never show evidence from a source the viewer cannot open.
async function withAccess(d) {
  if (!d) return d;
  const ok = await atl.canAccess(d.source_type, d.source_id);
  return ok ? { ...d, evidence_accessible: true }
    : { ...d, evidence_accessible: false, evidence_quote: '', source_url: '' };
}

async function indexDecision(d) {
  if (!aiEnabled()) return;
  try {
    await store.putEmbedding(d.id, await embedOne([d.title, d.decision, ...(d.reasoning || [])].join('. ')));
  } catch (e) { /* search falls back to keywords */ }
}

const facetOf = (items, pick) => {
  const m = new Map();
  items.forEach((d) => pick(d).forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
};

// ---------------- overview ----------------
resolver.define('getOverview', async () => {
  const [decisions, conflicts] = await Promise.all([store.listDecisions(), store.listConflicts()]);
  const by = (s) => decisions.filter((d) => d.status === s);
  const open = conflicts.filter((c) => c.status === 'open').sort(newest);
  return {
    empty: decisions.length === 0,
    ai: aiEnabled(),
    counts: { active: by('active').length, candidate: by('candidate').length, superseded: by('superseded').length, conflicts: open.length },
    recent: by('active').sort(newest).slice(0, 5),
    conflicts: open.slice(0, 5),
  };
});

// ---------------- decisions ----------------
resolver.define('searchDecisions', async ({ payload = {} }) => {
  const { query = '', status = 'active', category = '', technology = '' } = payload;
  const base = (await store.listDecisions()).filter((d) => d.status === 'active' || d.status === 'superseded');
  let pool = status === 'all' ? base : base.filter((d) => d.status === status);
  const facets = { categories: facetOf(pool, (d) => (d.category ? [d.category] : [])), technologies: facetOf(pool, (d) => d.technology || []).slice(0, 12) };
  if (category) pool = pool.filter((d) => d.category === category);
  if (technology) pool = pool.filter((d) => (d.technology || []).includes(technology));

  let results; let semantic = false;
  if (query.trim()) {
    let qe = null; let emb = {};
    if (aiEnabled()) {
      try { qe = await embedOne(query); emb = await store.embeddingMap(); semantic = true; } catch (e) { qe = null; emb = {}; semantic = false; }
    }
    results = rankDecisions(query, pool, emb, qe, 20);
  } else {
    results = pool.sort(newest);
  }
  return { results, facets, semantic };
});

resolver.define('getDecision', async ({ payload }) => {
  const d = await store.getDecision(payload.id);
  if (!d) throw new Error('That decision no longer exists.');
  const successor = d.superseded_by ? await store.getDecision(d.superseded_by) : null;
  const conflicts = (await store.listConflicts()).filter((c) => c.decision_id === d.id && c.status === 'open');
  return { decision: await withAccess(d), successor, conflicts };
});

resolver.define('listCandidates', async () => {
  const list = (await store.listDecisions()).filter((d) => d.status === 'candidate').sort((a, b) => b.confidence - a.confidence);
  return Promise.all(list.map(withAccess));
});

resolver.define('updateDecision', async ({ payload }) => {
  const { id, action, patch = {} } = payload;
  const d = await store.getDecision(id);
  if (!d) throw new Error('That decision no longer exists.');
  if (action === 'confirm') {
    if (d.status !== 'candidate') throw new Error('Only candidates can be confirmed.');
    Object.assign(d, patch, { status: 'active' });
    addHistory(d, 'Confirmed by a reviewer');
    await store.addFeedback({ decisionId: id, action: 'confirm', edited: Object.keys(patch).length > 0 });
    await indexDecision(d);
  } else if (action === 'dismiss') {
    d.status = 'dismissed'; addHistory(d, 'Dismissed');
    await store.addFeedback({ decisionId: id, action: 'dismiss' });
  } else if (action === 'supersede') {
    d.status = 'superseded'; addHistory(d, 'Marked as superseded');
  } else if (action === 'reactivate') {
    d.status = 'active'; addHistory(d, 'Reactivated');
  } else {
    throw new Error(`Unknown action: ${action}`);
  }
  await store.putDecision(d);
  return d;
});

// ---------------- analysis ----------------
async function runAnalysis(task) {
  const active = (await store.listDecisions()).filter((d) => d.status === 'active');
  const text = `${task.title} ${task.description || ''}`;
  let qe = null; let emb = {};
  if (aiEnabled()) {
    try { qe = await embedOne(text); emb = await store.embeddingMap(); } catch (e) { qe = null; emb = {}; }
  }
  const candidates = rankDecisions(text, active, emb, qe, 8);
  return analyzeTask({ title: task.title, description: task.description || '' }, candidates);
}

// Cached analyses keep only decision ids; decisions are re-read (and access re-checked) on every view.
async function hydrate(res) {
  const findings = await Promise.all(res.findings.map(async (f) => ({ ...f, decision: await withAccess(await store.getDecision(f.decision_id)) })));
  return { ...res, findings: findings.filter((f) => f.decision) };
}

resolver.define('analyzeText', async ({ payload }) => {
  const res = await runAnalysis({ title: payload.title, description: payload.description });
  return hydrate({ ...res, analyzed_at: new Date().toISOString() });
});

resolver.define('analyzeIssue', async ({ payload }) => {
  const issue = await atl.getIssue(payload.key);
  const res = await runAnalysis({ title: issue.title, description: issue.text });
  const result = { ...res, issue_key: issue.id, analyzed_at: new Date().toISOString() };
  await store.putAnalysis(issue.id, result);
  for (const f of res.findings.filter((x) => x.classification === 'direct_conflict' || x.classification === 'potential_conflict')) {
    const id = `CF-${issue.id}-${f.decision_id}`;
    const existing = await store.getConflict(id);
    await store.putConflict({
      id, issue_key: issue.id, issue_title: issue.title, issue_url: issue.url, decision_id: f.decision_id,
      classification: f.classification, explanation: f.explanation, next_steps: f.next_steps,
      status: existing?.status || 'open', created_at: existing?.created_at || today(),
    });
  }
  return hydrate(result);
});

resolver.define('getAnalysis', async ({ payload }) => {
  const cached = await store.getAnalysis(payload.key);
  return cached ? hydrate(cached) : null;
});

resolver.define('listConflicts', async ({ payload = {} }) => {
  const list = (await store.listConflicts()).filter((c) => c.status === (payload.status || 'open')).sort(newest);
  return Promise.all(list.map(async (c) => ({ ...c, decision: await store.getDecision(c.decision_id) })));
});

resolver.define('updateConflict', async ({ payload }) => {
  const c = await store.getConflict(payload.id);
  if (!c) throw new Error('That conflict no longer exists.');
  c.status = payload.status;
  await store.putConflict(c);
  return c;
});

// ---------------- sources ----------------
resolver.define('listPages', async ({ payload = {} }) => atl.listPages(payload.query));
resolver.define('listIssues', async ({ payload = {} }) => atl.searchIssues(payload.query));

resolver.define('importSource', async ({ payload }) => {
  const source = payload.type === 'Jira' ? await atl.getIssue(payload.id) : await atl.getPage(payload.id);
  const { engine, candidates } = await extractDecisions(source);
  const known = new Set((await store.listDecisions()).map((d) => d.content_hash).filter(Boolean));
  let added = 0; let skipped = 0;
  for (const c of candidates) {
    if (known.has(c.content_hash)) { skipped++; continue; }
    const id = await store.nextId('DEC');
    await store.putDecision({
      id, title: c.title, summary: c.decision, decision: c.decision, reasoning: c.reasoning,
      alternatives_rejected: c.alternatives_rejected, technology: c.technology, category: c.category,
      status: 'candidate', confidence: c.confidence, owner: c.owner, source_type: source.type, source_id: source.id,
      source_url: source.url, evidence_quote: c.evidence_quote, evidence_verified: c.evidence_verified,
      created_at: today(), content_hash: c.content_hash, superseded_by: null,
      history: [{ at: today(), note: `Extracted from ${source.type} ${source.id}` }],
    });
    known.add(c.content_hash); added++;
  }
  return { source: { type: source.type, id: source.id, title: source.title }, engine, found: candidates.length, added, skipped };
});

// ---------------- demo data ----------------
resolver.define('seedDemo', async () => {
  if ((await store.listDecisions()).length) return { seeded: 0 };
  const idByKey = {};
  const made = [];
  for (const s of SEED) {
    const id = await store.nextId('DEC');
    idByKey[s.key] = id;
    made.push({ ...s, id });
  }
  for (const d of made) {
    d.superseded_by = d.superseded_by ? idByKey[d.superseded_by] : null;
    d.history = [...(d.history || []), { at: d.created_at, note: 'Recorded (demo data)' }];
    await store.putDecision(d);
    if (d.status === 'active') await indexDecision(d);
  }
  return { seeded: made.length };
});

export const handler = resolver.getDefinitions();
