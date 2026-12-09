// Pure hybrid ranking: semantic similarity + keyword overlap + metadata + recency.
import { tokens, cosine, norm } from '../utils/text.js';

export function rankDecisions(query, decisions, embeddings = {}, queryEmbedding = null, k = 8) {
  const qTokens = new Set(tokens(query));
  const qNorm = norm(query);
  const now = Date.now();
  const scored = decisions.map((d) => {
    const blob = [d.title, d.decision, d.summary, ...(d.reasoning || []), ...(d.alternatives_rejected || []),
      ...(d.technology || []), d.category].join(' ');
    const dTokens = new Set(tokens(blob));
    let overlap = 0;
    qTokens.forEach((t) => { if (dTokens.has(t)) overlap++; });
    const keyword = qTokens.size ? (overlap / Math.sqrt(qTokens.size * Math.max(dTokens.size, 1))) * 2 : 0;
    const techBoost = (d.technology || []).some((t) => qNorm.includes(norm(t))) ? 0.25 : 0;
    const sem = queryEmbedding && embeddings[d.id] ? Math.max(0, cosine(queryEmbedding, embeddings[d.id])) : null;
    const ageDays = Math.max(0, (now - new Date(d.created_at || now).getTime()) / 864e5);
    const recency = 0.05 / (1 + ageDays / 365);
    const base = sem !== null ? 0.6 * sem + 0.4 * Math.min(1, keyword) : Math.min(1, keyword);
    return { d, score: base + techBoost + recency };
  });
  return scored.filter((s) => s.score > 0.12).sort((a, b) => b.score - a.score).slice(0, k)
    .map((s) => ({ ...s.d, _score: Math.round(s.score * 100) / 100 }));
}
