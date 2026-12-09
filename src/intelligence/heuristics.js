// Pure, deterministic fallbacks used when no AI provider key is configured,
// and as a safety net when the provider is unavailable.
import { tokens, norm } from '../utils/text.js';

const CUES = /(we (have )?decided|decision:|we will|we chose|we agreed|agreed to|do not use|don't use|must not|rejected|we are not|instead of|going with|standardi[sz]e)/i;

export function heuristicExtract(source) {
  const sentences = source.text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 25);
  const hits = sentences.filter((s) => CUES.test(s)).slice(0, 5);
  return hits.map((s) => ({
    title: s.length > 80 ? s.slice(0, 77) + '...' : s,
    decision: s, reasoning: [], alternatives_rejected: [], technology: [],
    category: 'Architecture', status: 'proposed', owner: '', decided_at: '',
    confidence: 0.4, evidence_quote: s,
  }));
}

export function heuristicAnalyze(task, candidates) {
  const taskTokens = new Set(tokens(`${task.title} ${task.description}`));
  const taskNorm = norm(`${task.title} ${task.description}`);
  const findings = [];
  for (const d of candidates) {
    const hitRejected = (d.alternatives_rejected || []).find((alt) => {
      const t = tokens(alt);
      return t.length && t.every((w) => taskTokens.has(w));
    });
    const techHit = (d.technology || []).some((t) => taskNorm.includes(norm(t)));
    if (hitRejected && d.status === 'active') {
      findings.push({
        decision_id: d.id, classification: 'potential_conflict',
        explanation: `This task mentions "${hitRejected}", which decision ${d.id} rejected. Check whether the original reasoning still applies.`,
        next_steps: ['Read the rationale and source evidence', 'Ask the decision owner whether circumstances have changed'],
      });
    } else if (techHit) {
      findings.push({
        decision_id: d.id, classification: 'related_decision',
        explanation: `This task touches ${(d.technology || []).join(', ')}, which decision ${d.id} covers.`,
        next_steps: ['Review the decision before starting work'],
      });
    }
  }
  return findings;
}

export const SEVERITY = ['no_known_conflict', 'related_decision', 'potential_conflict', 'direct_conflict'];
export const overall = (findings) => findings.reduce(
  (acc, f) => (SEVERITY.indexOf(f.classification) > SEVERITY.indexOf(acc) ? f.classification : acc), 'no_known_conflict');
