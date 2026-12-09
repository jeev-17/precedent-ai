// Provider abstraction. Default provider: Google Gemini (free tier, key from aistudio.google.com).
// One key covers chat + embeddings. To swap providers, change the two functions in `provider`
// and the egress domain in manifest.yml.
// Set the secret with:  forge variables set --encrypt GEMINI_API_KEY <key>
// Optional model overrides: GEMINI_CHAT_MODEL, GEMINI_EMBED_MODEL
import { fetch } from '@forge/api';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const cfg = () => ({
  key: process.env.GEMINI_API_KEY,
  chat: process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite',
  embed: process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001',
});

export const aiEnabled = () => Boolean(cfg().key);

async function post(path, body) {
  const res = await fetch(`${BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg().key },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.text()).slice(0, 200); } catch (e) { /* ignore */ }
    throw new Error(`AI provider returned HTTP ${res.status} ${detail}`);
  }
  return res.json();
}

const parseJSON = (text) => JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim());

// Forge functions are killed after 25s, so every AI call is time-boxed. Models are tried in order;
// busy, slow or missing models (404/429/5xx/timeout) fall through to the next one, while auth or
// request errors (400/401/403) stop immediately so real problems are not hidden.
const chatModels = () => [...new Set([cfg().chat, 'gemini-3.1-flash-lite', 'gemini-3.8-flash'])];
const RETRYABLE = /HTTP (404|429|500|502|503|504)/;
const BUDGET_MS = 16000;
const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('HTTP 504 timed out')), ms);
  promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});

const provider = {
  async chatJSON(system, user) {
    const started = Date.now();
    let lastErr = new Error('HTTP 504 no time left');
    for (const model of chatModels()) {
      const remaining = BUDGET_MS - (Date.now() - started);
      if (remaining < 3000) break;
      try {
        const j = await withTimeout(post(`models/${model}:generateContent`, {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }), Math.min(remaining, 9000));
        const parts = j.candidates?.[0]?.content?.parts || [];
        const text = parts.filter((p) => !p.thought).map((p) => p.text || '').join('');
        if (!text) throw new Error('HTTP 502 empty response');
        return parseJSON(text);
      } catch (e) {
        lastErr = e;
        console.error(`Gemini model ${model} failed:`, e.message);
        if (!RETRYABLE.test(e.message)) throw e;
      }
    }
    throw lastErr;
  },
  async embed(texts) {
    const out = [];
    for (const t of texts) {
      const j = await post(`models/${cfg().embed}:embedContent`, {
        model: `models/${cfg().embed}`,
        content: { parts: [{ text: t }] },
        outputDimensionality: 768,
      });
      out.push(j.embedding.values);
    }
    return out;
  },
};

export const chatJSON = (s, u) => provider.chatJSON(s, u);
export async function embedOne(text) {
  const [v] = await provider.embed([text.slice(0, 6000)]);
  return v;
}