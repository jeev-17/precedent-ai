#!/usr/bin/env node
// Precedent MCP bridge: lets MCP clients that speak the older protocol (initialize + sessions)
// talk to Atlassian's Forge MCP endpoint, which speaks MCP 2026-07-28 (stateless: no handshake,
// protocol info in params._meta, and Mcp-Method / Mcp-Name headers mirroring the body).
//
// The client runs this script as a local stdio MCP server. No dependencies; needs Node 18+.
// Sign-in: reuses the token that `mcp-remote` already saved in ~/.mcp-auth after you authorized
// Precedent (see README steps). The token is only ever sent to the endpoint below.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const REMOTE = process.env.PRECEDENT_MCP_URL
  || 'https://mcp.atlassian.com/forge/3dda8a0a-a0a5-48e0-99cd-4077b168ba23';
const PROTOCOL = '2026-07-28';
const META = {
  'io.modelcontextprotocol/protocolVersion': PROTOCOL,
  'io.modelcontextprotocol/clientInfo': { name: 'precedent-mcp-bridge', version: '0.1.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
};
const log = (...a) => process.stderr.write(`[precedent-bridge] ${a.join(' ')}\n`);

function findToken() {
  if (process.env.PRECEDENT_MCP_TOKEN) return process.env.PRECEDENT_MCP_TOKEN;
  const root = process.env.PRECEDENT_AUTH_DIR || path.join(os.homedir(), '.mcp-auth');
  const found = [];
  const walk = (dir, depth = 0) => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth < 3) walk(p, depth + 1);
      else if (e.name.endsWith('_tokens.json')) found.push({ p, t: fs.statSync(p).mtimeMs });
    }
  };
  walk(root);
  found.sort((a, b) => b.t - a.t);
  for (const f of found) {
    try {
      const j = JSON.parse(fs.readFileSync(f.p, 'utf8'));
      if (j.access_token) return j.access_token;
    } catch (e) { /* try the next file */ }
  }
  return null;
}

async function remote(method, params, id) {
  const token = findToken();
  if (!token) throw rpcError(-32001, 'Not signed in. Authorize Precedent once with mcp-remote (see README), then retry.');
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': PROTOCOL,
    'Mcp-Method': method,
    Authorization: `Bearer ${token}`,
  };
  if (method === 'tools/call') headers['Mcp-Name'] = params.name;
  const body = { jsonrpc: '2.0', id, method, params: { ...params, _meta: { ...(params?._meta || {}), ...META } } };
  const res = await fetch(REMOTE, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = await res.text();
  if (res.status === 401 || res.status === 403) {
    throw rpcError(-32001, `Atlassian rejected the saved sign-in (HTTP ${res.status}). Re-authorize: in your MCP app reload the old mcp-remote entry once, then retry.`);
  }
  let msg = null;
  const ctype = res.headers.get('content-type') || '';
  try {
    if (ctype.includes('text/event-stream')) {
      for (const line of text.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue;
        try { const m = JSON.parse(line.slice(5).trim()); if (m.id === id || m.result || m.error) msg = m; } catch (e) { /* skip */ }
      }
    } else {
      msg = JSON.parse(text);
    }
  } catch (e) { /* handled below */ }
  if (!msg) throw rpcError(-32000, `Unexpected response (HTTP ${res.status}): ${text.slice(0, 300)}`);
  if (msg.error) throw rpcError(msg.error.code, msg.error.message, msg.error.data);
  return msg.result || {};
}

function rpcError(code, message, data) { const e = new Error(message); e.rpc = { code, message, data }; return e; }
const clean = (r) => { const { resultType, ttlMs, cacheScope, _meta, ...rest } = r; return rest; };
const send = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`);

async function handle(msg) {
  const { id, method, params = {} } = msg;
  if (id === undefined) return; // notification (e.g. notifications/initialized)
  try {
    if (method === 'initialize') {
      return send({ jsonrpc: '2.0', id, result: {
        protocolVersion: params.protocolVersion || '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'Precedent (via bridge)', version: '0.1.0' },
      } });
    }
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: clean(await remote('tools/list', {}, id)) });
    if (method === 'tools/call') {
      return send({ jsonrpc: '2.0', id, result: clean(await remote('tools/call', { name: params.name, arguments: params.arguments || {} }, id)) });
    }
    if (method === 'resources/list') return send({ jsonrpc: '2.0', id, result: { resources: [] } });
    if (method === 'prompts/list') return send({ jsonrpc: '2.0', id, result: { prompts: [] } });
    return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (e) {
    log('error:', e.message);
    return send({ jsonrpc: '2.0', id, error: e.rpc || { code: -32000, message: e.message } });
  }
}

log(`ready, forwarding to ${REMOTE}`);
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  let msg; try { msg = JSON.parse(line); } catch (e) { return log('bad JSON from client'); }
  handle(msg);
});