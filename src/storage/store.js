// Storage on Forge Key-Value Store with prefixed keys:
//   dec:<id>  decision records      emb:<id>  embeddings (kept separate: large)
//   conf:<id> conflicts             ana:<issueKey> cached analyses
//   fb:<n>    user feedback         meta:counter id sequence
import { kvs, WhereConditions } from '@forge/kvs';

async function listPrefix(prefix) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const r = await q.getMany();
    out.push(...r.results.map((x) => x.value));
    cursor = r.nextCursor;
  } while (cursor);
  return out;
}

export async function nextId(kind = 'DEC') {
  const n = ((await kvs.get(`meta:counter:${kind}`)) || 0) + 1;
  await kvs.set(`meta:counter:${kind}`, n);
  return `${kind}-${String(n).padStart(3, '0')}`;
}

export const getDecision = (id) => kvs.get(`dec:${id}`);
export const putDecision = (d) => kvs.set(`dec:${d.id}`, d);
export const listDecisions = () => listPrefix('dec:');

export const putEmbedding = (id, v) => kvs.set(`emb:${id}`, v);
export async function embeddingMap() {
  const out = {};
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith('emb:')).limit(100);
    if (cursor) q = q.cursor(cursor);
    const r = await q.getMany();
    r.results.forEach((x) => { out[x.key.slice(4)] = x.value; });
    cursor = r.nextCursor;
  } while (cursor);
  return out;
}

export const putConflict = (c) => kvs.set(`conf:${c.id}`, c);
export const getConflict = (id) => kvs.get(`conf:${id}`);
export const listConflicts = () => listPrefix('conf:');

export const putAnalysis = (key, a) => kvs.set(`ana:${key}`, a);
export const getAnalysis = (key) => kvs.get(`ana:${key}`);

export async function addFeedback(entry) {
  const n = ((await kvs.get('meta:counter:FB')) || 0) + 1;
  await kvs.set('meta:counter:FB', n);
  await kvs.set(`fb:${n}`, { ...entry, at: new Date().toISOString() });
}
