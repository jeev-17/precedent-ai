import { aiEnabled, chatJSON } from '../services/ai.service.js';
import { heuristicAnalyze, overall } from './heuristics.js';

const CLASSES = ['direct_conflict', 'potential_conflict', 'related_decision', 'no_known_conflict'];

const SYSTEM = `You compare a new engineering task against historical decisions.
Return JSON: {"summary":"one sentence","findings":[{"decision_id","classification":
"direct_conflict|potential_conflict|related_decision","explanation","next_steps":[]}]}.
Definitions: direct_conflict = the task clearly contradicts an ACTIVE decision. potential_conflict = some aspects
look inconsistent. related_decision = relevant but not contradictory.
Rules: only use decision_ids from the list provided. Similar wording alone is never a conflict. If a decision is
not relevant, omit it. Ground every explanation ONLY in the provided decision fields (title, decision, reasoning,
alternatives_rejected). Do not add risks, requirements, audit or compliance claims, or technical recommendations
that do not appear in those fields. If the reasoning is thin, say so briefly instead of elaborating. next_steps must
be review actions only (read the decision and its evidence, ask the owner, request a decision review). Never
propose a replacement architecture. Never invent facts.`;

export async function analyzeTask(task, candidates) {
  if (!candidates.length) {
    return { engine: 'none', overall: 'no_known_conflict', summary: 'No relevant confirmed decisions were found.', findings: [] };
  }
  let findings; let engine = 'heuristic'; let summary = '';
  if (aiEnabled()) {
    try {
      const list = candidates.map((d) => ({
        id: d.id, status: d.status, title: d.title, decision: d.decision, reasoning: d.reasoning,
        alternatives_rejected: d.alternatives_rejected, technology: d.technology,
      }));
      const out = await chatJSON(SYSTEM,
        `TASK\nTitle: ${task.title}\nDescription: ${task.description}\n\nDECISIONS\n${JSON.stringify(list)}`);
      findings = sanitize(out.findings, candidates);
      summary = String(out.summary || '').slice(0, 300);
      engine = 'ai';
    } catch (e) {
      console.error('AI conflict analysis failed:', e.message);
      findings = heuristicAnalyze(task, candidates);
    }
  } else {
    findings = heuristicAnalyze(task, candidates);
  }
  const top = overall(findings);
  return {
    engine, overall: top, findings,
    summary: summary || defaultSummary(top, findings.length),
  };
}

// Guardrails: valid ids only, valid classes only, and a decision that is not active
// can never produce a "direct conflict".
function sanitize(findings = [], candidates) {
  const byId = Object.fromEntries(candidates.map((d) => [d.id, d]));
  return findings.filter((f) => byId[f.decision_id]).map((f) => {
    let classification = CLASSES.includes(f.classification) ? f.classification : 'related_decision';
    if (classification === 'direct_conflict' && byId[f.decision_id].status !== 'active') classification = 'potential_conflict';
    return {
      decision_id: f.decision_id, classification,
      explanation: String(f.explanation || '').slice(0, 500),
      next_steps: (f.next_steps || []).map(String).slice(0, 4),
    };
  });
}

function defaultSummary(top, n) {
  if (top === 'no_known_conflict') return 'No known conflict with recorded decisions.';
  return `${n} relevant decision${n === 1 ? '' : 's'} found. Review before starting work.`;
}