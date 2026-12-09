// Pure helpers (no Forge imports) so they are unit-testable.

const STOP = new Set(('the and for with that this from are was were will would should could into onto over under about ' +
  'have has had not but can use using used our their them they you your all any new via per than then also').split(' '));

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'doc' ? '\n' : '');
  const blocks = ['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote', 'tableRow'];
  return blocks.includes(node.type) ? inner + '\n' : inner;
}

export function stripHtml(html = '') {
  return html
    .replace(/<(br|\/p|\/li|\/h\d|\/tr|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

export const norm = (s = '') => s.toLowerCase().replace(/\s+/g, ' ').trim();

export function tokens(s = '') {
  return norm(s).split(/[^a-z0-9+#.]+/).map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w.length > 1 && !STOP.has(w));
}

export function hash(s = '') {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

export function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function chunkText(text, max = 6000) {
  if (text.length <= max) return [text];
  const out = []; let cur = '';
  for (const para of text.split('\n')) {
    if ((cur + para).length > max && cur) { out.push(cur); cur = ''; }
    cur += para + '\n';
  }
  if (cur.trim()) out.push(cur);
  return out;
}

export const supportedBy = (quote, source) => !!quote && norm(source).includes(norm(quote).slice(0, 120));
