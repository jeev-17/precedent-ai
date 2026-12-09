// Every call runs asUser(): results respect the viewer's Jira/Confluence permissions.
import api, { route } from '@forge/api';
import { adfToText, stripHtml } from '../utils/text.js';

const asUser = () => api.asUser();

// ---------- Jira ----------
export async function getIssue(key) {
  const res = await asUser().requestJira(
    route`/rest/api/3/issue/${key}?fields=summary,description,issuetype,status,labels,project`);
  if (!res.ok) throw new Error(`Cannot read issue ${key} (HTTP ${res.status}). Check the key and your access.`);
  const j = await res.json();
  const cres = await asUser().requestJira(route`/rest/api/3/issue/${key}/comment?maxResults=50&orderBy=created`);
  const comments = cres.ok ? ((await cres.json()).comments || []) : [];
  const description = adfToText(j.fields.description).trim();
  const commentText = comments.map((c) => `${c.author?.displayName || 'Someone'}: ${adfToText(c.body).trim()}`).join('\n');
  const base = new URL(j.self).origin;
  return {
    type: 'Jira', id: j.key, title: j.fields.summary, description,
    text: `${j.fields.summary}\n${description}\n${commentText}`.trim(),
    url: `${base}/browse/${j.key}`,
    meta: { status: j.fields.status?.name, issuetype: j.fields.issuetype?.name, project: j.fields.project?.key },
  };
}

export async function searchIssues(text) {
  const clean = (text || '').replace(/["\\]/g, ' ').trim();
  const jql = clean
    ? `text ~ "${clean}" AND updated >= -365d ORDER BY updated DESC`
    : 'updated >= -90d ORDER BY updated DESC';
  const res = await asUser().requestJira(route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status&maxResults=20`);
  if (!res.ok) throw new Error(`Jira search failed (HTTP ${res.status}).`);
  const j = await res.json();
  return (j.issues || []).map((i) => ({ id: i.key, title: i.fields.summary, status: i.fields.status?.name }));
}

// ---------- Confluence ----------
export async function listPages(query) {
  const clean = (query || '').replace(/["\\]/g, ' ').trim();
  const cql = clean ? `type = page AND title ~ "${clean}" ORDER BY lastmodified DESC` : 'type = page ORDER BY lastmodified DESC';
  const res = await asUser().requestConfluence(route`/wiki/rest/api/content/search?cql=${cql}&limit=25&expand=space,version`);
  if (!res.ok) throw new Error(`Confluence search failed (HTTP ${res.status}).`);
  const j = await res.json();
  return (j.results || []).map((p) => ({
    id: p.id, title: p.title, space: p.space?.name, updated: p.version?.when,
  }));
}

export async function getPage(id) {
  const res = await asUser().requestConfluence(route`/wiki/rest/api/content/${id}?expand=body.storage,version,space`);
  if (!res.ok) throw new Error(`Cannot read page ${id} (HTTP ${res.status}).`);
  const j = await res.json();
  const text = stripHtml(j.body?.storage?.value || '');
  return {
    type: 'Confluence', id: j.id, title: j.title, description: '', text: `${j.title}\n${text}`,
    url: `${j._links?.base || ''}${j._links?.webui || ''}`,
    meta: { space: j.space?.name },
  };
}

// ---------- Access re-validation ----------
// A stored decision must never expose evidence from a source the viewer cannot open.
export async function canAccess(sourceType, sourceId) {
  try {
    if (sourceType === 'Jira') {
      const r = await asUser().requestJira(route`/rest/api/3/issue/${sourceId}?fields=summary`);
      return r.ok;
    }
    if (sourceType === 'Confluence') {
      const r = await asUser().requestConfluence(route`/wiki/rest/api/content/${sourceId}`);
      return r.ok;
    }
    return true; // Demo / manual sources
  } catch (e) {
    return false;
  }
}
