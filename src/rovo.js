// Rovo agent actions. All four are read-only (actionVerb GET): the agent can search, explain and
// analyze, but it can never create, change or delete decisions or Jira issues.
// Each handler runs as the invoking user, and evidence is only returned when that user can open
// the original Jira or Confluence source.
import * as store from './storage/store.js';
import * as atl from './services/atlassian.service.js';
import { aiEnabled, embedOne } from './services/ai.service.js';
import { analyzeTask } from './intelligence/conflict-detector.js';
import { rankDecisions } from './intelligence/retrieval.js';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/i;
const confirmed = (d) => d.status === 'active' || d.status === 'superseded';

async function present(d) {
  const ok = await atl.canAccess(d.source_type, d.source_id);
  return {
    id: d.id, title: d.title, status: d.status,
    verified: d.status === 'active' || d.status === 'superseded',
    decision: d.decision, reasoning: d.reasoning || [], alternatives_rejected: d.alternatives_rejected || [],
    technology: d.technology || [], category: d.category, owner: d.owner, recorded: d.created_at,
    superseded_by: d.superseded_by || null,
    source: ok
      ? { type: d.source_type, id: d.source_id, url: d.source_url, quote: d.evidence_quote, quote_found_in_source: Boolean(d.evidence_verified) }
      : { type: d.source_type, note: 'The current user cannot open the original source, so its evidence is hidden.' },
  };
}

const fail = (e) => ({ error: e.message || String(e) });

export async function searchDecisions(payload) {
  try {
    const query = String(payload.query || '').trim();
    if (!query) return { error: 'Please provide what to search for.' };
    const pool = (await store.listDecisions()).filter(confirmed);
    let qe = null; let emb = {};
    if (aiEnabled()) {
      try { qe = await embedOne(query); emb = await store.embeddingMap(); } catch (e) { qe = null; emb = {}; }
    }
    const top = rankDecisions(query, pool, emb, qe, 5);
    return {
      note: 'Only confirmed decisions are searched. Unreviewed AI-extracted candidates are never included.',
      count: top.length, decisions: await Promise.all(top.map(present)),
    };
  } catch (e) { return fail(e); }
}

export async function getDecision(payload) {
  try {
    const id = String(payload.decisionId || '').trim().toUpperCase();
    const d = id ? await store.getDecision(id) : null;
    if (!d) return { error: `No decision with ID "${id}" was found.` };
    const out = await present(d);
    if (d.status === 'candidate' || d.status === 'dismissed') {
      out.warning = 'This is an unconfirmed AI-extracted candidate, not a verified organizational decision.';
    }
    const successor = d.superseded_by ? await store.getDecision(d.superseded_by) : null;
    if (successor) out.superseded_by_decision = { id: successor.id, title: successor.title };
    out.history = d.history || [];
    return out;
  } catch (e) { return fail(e); }
}

export async function analyzeIssue(payload) {
  try {
    const fromInput = String(payload.issueKey || '').trim().toUpperCase();
    const key = ISSUE_KEY.test(fromInput) ? fromInput : payload.context?.jira?.issueKey;
    if (!key) return { error: 'Please give a Jira issue key such as KAN-4, or open the agent from an issue.' };
    const issue = await atl.getIssue(String(key));
    const pool = (await store.listDecisions()).filter((d) => d.status === 'active');
    const text = `${issue.title} ${issue.text}`;
    let qe = null; let emb = {};
    if (aiEnabled()) {
      try { qe = await embedOne(text); emb = await store.embeddingMap(); } catch (e) { qe = null; emb = {}; }
    }
    const candidates = rankDecisions(text, pool, emb, qe, 8);
    const res = await analyzeTask({ title: issue.title, description: issue.text }, candidates);
    const byId = Object.fromEntries(pool.map((d) => [d.id, d]));
    const findings = await Promise.all(res.findings.filter((f) => byId[f.decision_id]).map(async (f) => ({
      classification: f.classification, explanation: f.explanation, next_steps: f.next_steps,
      decision: await present(byId[f.decision_id]),
    })));
    return {
      issue: { key: issue.id, title: issue.title }, overall: res.overall, summary: res.summary,
      analysis_engine: res.engine === 'ai' ? 'AI' : 'keyword matching',
      note: 'Findings are suggestions for human review, not final judgments.', findings,
    };
  } catch (e) { return fail(e); }
}

export async function findConflicts(payload) {
  try {
    const key = String(payload.issueKey || '').trim().toUpperCase();
    const open = (await store.listConflicts()).filter((c) => c.status === 'open' && (!key || c.issue_key === key));
    if (!open.length) {
      return { count: 0, conflicts: [], note: 'No open conflicts are recorded. Run an issue analysis to check a specific issue.' };
    }
    const conflicts = await Promise.all(open.slice(0, 10).map(async (c) => {
      const d = await store.getDecision(c.decision_id);
      return {
        issue: c.issue_key, issue_title: c.issue_title, classification: c.classification, explanation: c.explanation,
        decision: d ? { id: d.id, title: d.title } : { id: c.decision_id },
      };
    }));
    return { count: open.length, conflicts };
  } catch (e) { return fail(e); }
}