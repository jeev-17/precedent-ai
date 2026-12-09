import { aiEnabled, chatJSON } from '../services/ai.service.js';
import { chunkText, hash, norm, supportedBy } from '../utils/text.js';
import { heuristicExtract } from './heuristics.js';

const SYSTEM = `You extract engineering decisions from Jira and Confluence text.
Return JSON: {"decisions":[{"title","decision","reasoning":[],"alternatives_rejected":[],"technology":[],
"category":"Architecture|Security|Data|Process|Product|Infrastructure","status":"proposed|accepted|rejected|superseded",
"owner","decided_at","confidence":0-1,"evidence_quote"}]}.
Rules: only extract decisions explicitly stated in the text. Never invent owners, dates or reasons (use "" or []).
"evidence_quote" MUST be copied verbatim from the text (max 200 chars). If no decision exists, return {"decisions":[]}.`;

export async function extractDecisions(source) {
  let raw = []; let engine = 'heuristic';
  if (aiEnabled()) {
    try {
      for (const chunk of chunkText(source.text).slice(0, 3)) {
        const out = await chatJSON(SYSTEM, `Source: ${source.type} ${source.id} - ${source.title}\n\n${chunk}`);
        raw.push(...(out.decisions || []));
      }
      engine = 'ai';
    } catch (e) {
      console.error('AI extraction failed:', e.message);
      raw = heuristicExtract(source); // provider down: degrade gracefully
    }
  } else {
    raw = heuristicExtract(source);
  }
  return { engine, candidates: raw.map((r) => validate(r, source)).filter(Boolean) };
}

// Validation: required fields + the evidence quote must actually appear in the source.
function validate(r, source) {
  if (!r?.title || !r?.decision) return null;
  const supported = supportedBy(r.evidence_quote, source.text);
  let confidence = Math.min(1, Math.max(0, Number(r.confidence) || 0.5));
  if (!supported) confidence = Math.min(confidence, 0.45);
  return {
    title: String(r.title).slice(0, 140),
    decision: String(r.decision).slice(0, 600),
    reasoning: (r.reasoning || []).map(String).slice(0, 6),
    alternatives_rejected: (r.alternatives_rejected || []).map(String).slice(0, 6),
    technology: (r.technology || []).map(String).slice(0, 8),
    category: r.category || 'Architecture',
    stance: r.status || 'proposed',
    owner: r.owner || '', decided_at: r.decided_at || '',
    confidence: Math.round(confidence * 100) / 100,
    evidence_verified: supported,
    evidence_quote: supported ? String(r.evidence_quote).slice(0, 240) : '',
    content_hash: hash(`${source.type}:${source.id}:${norm(r.decision)}`),
  };
}
