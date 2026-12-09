import test from 'node:test';
import assert from 'node:assert/strict';
import { tokens, cosine, supportedBy, stripHtml, adfToText } from '../src/utils/text.js';
import { heuristicAnalyze, overall } from '../src/intelligence/heuristics.js';
import { rankDecisions } from '../src/intelligence/retrieval.js';
import { SEED } from '../src/seed.js';

const decisions = SEED.map((s, i) => ({ ...s, id: `DEC-${String(i + 1).padStart(3, '0')}` }));
const active = decisions.filter((d) => d.status === 'active');

test('tokens drop stop words and keep tech terms', () => {
  assert.deepEqual(tokens('Use Redis for the payments cache'), ['redis', 'payments', 'cache']);
});
test('cosine of identical vectors is 1', () => assert.equal(Math.round(cosine([1, 2], [1, 2]) * 100), 100));
test('evidence must appear in source', () => {
  assert.ok(supportedBy('stale reads', 'We rejected it because stale reads happen.'));
  assert.ok(!supportedBy('invented quote', 'Totally different text.'));
});
test('html and ADF are flattened', () => {
  assert.equal(stripHtml('<p>Hi &amp; bye</p>'), 'Hi & bye');
  assert.equal(adfToText({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }] }).trim(), 'x');
});
test('retrieval ranks the Redis payments decision first for a Redis task', () => {
  const r = rankDecisions('Implement Redis caching for payment sessions', active);
  assert.equal(r[0].title, 'Avoid Redis for payment session state');
});
test('Redis caching task is flagged as a potential conflict', () => {
  const task = { title: 'Implement Redis caching for payment sessions', description: 'Speed up checkout with Redis caching.' };
  const f = heuristicAnalyze(task, rankDecisions(`${task.title} ${task.description}`, active));
  assert.equal(overall(f), 'potential_conflict');
});
test('unrelated task is not flagged', () => {
  const task = { title: 'Update the footer copyright year', description: 'Static marketing page text change.' };
  const f = heuristicAnalyze(task, rankDecisions(`${task.title} ${task.description}`, active));
  assert.equal(overall(f), 'no_known_conflict');
});
test('similar wording alone is not a conflict (related only)', () => {
  const task = { title: 'Add PostgreSQL index on orders', description: 'Performance work.' };
  const f = heuristicAnalyze(task, rankDecisions(`${task.title} ${task.description}`, active));
  assert.notEqual(overall(f), 'direct_conflict');
  assert.notEqual(overall(f), 'potential_conflict');
});
