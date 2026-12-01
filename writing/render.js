/* Writing engine — shared by the Write page (in the browser) and the demo seeder (Node).
 * Turns simple text into HTML, and fills the post template. No dependencies.
 *
 * Writing rules (all optional, designed so pasted text just works):
 *   - every line is its own paragraph, so you can paste from Word/Docs as is
 *   - "## Heading", "### Subheading"
 *   - "- item", "* item" or "• item" make a bullet list;  "1. item" makes a numbered list
 *   - "> quote",  **bold**,  *italic*,  `code`,  [link text](https://…),  ![caption](/images/writing/pic.webp)
 *   - ``` fenced code ```   and   {{youtube VIDEO_ID}}   for a video
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WritingRender = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SITE = 'https://www.raymondmaharjan.com.np';
  const AUTHOR = 'Raymond Maharjan';

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 70) || 'untitled';
  const fmtDate = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const minutes = body => Math.max(1, Math.round((body.replace(/```[\s\S]*?```/g, ' ').match(/\S+/g) || []).length / 200));

  /* ---------- post file format: a small header, then the text ---------- */
  function parsePost(raw) {
    raw = raw.replace(/\r\n/g, '\n');
    const fm = {}; let body = raw;
    const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
    if (m) {
      body = raw.slice(m[0].length);
      m[1].split('\n').forEach(l => { const k = l.match(/^([\w-]+):\s*(.*)$/); if (k) fm[k[1]] = k[2].trim().replace(/^["']|["']$/g, ''); });
    }
    return { title: fm.title || '', date: fm.date || '', summary: fm.summary || '', tags: fm.tags || '', cover: fm.cover || '', draft: /^(true|yes)$/i.test(fm.draft || ''), body: body.replace(/^\n+/, '') };
  }
  function serializePost(p) {
    const one = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
    let out = `---\ntitle: ${one(p.title)}\ndate: ${p.date}\nsummary: ${one(p.summary)}\ntags: ${one(p.tags)}\n`;
    if (p.cover) out += `cover: ${one(p.cover)}\n`;
    if (p.draft) out += 'draft: true\n';
    return out + '---\n\n' + p.body.replace(/\s+$/, '') + '\n';
  }
  const tagList = t => String(t || '').split(',').map(x => x.trim()).filter(Boolean);

  /* ---------- text -> HTML ---------- */
  function inline(t, prefix) {
    const codes = [];
    t = t.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return `@@C${codes.length - 1}@@`; });
    t = esc(t);
    const fix = u => (u.startsWith('/') && !u.startsWith('//') ? prefix + u.slice(1) : u);
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => `<img src="${fix(u)}" alt="${a}" loading="lazy" decoding="async">`);
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, u) => `<a href="${fix(u)}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${a}</a>`);
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/~~([^~]+)~~/g, '<del>$1</del>');
    return t.replace(/@@C(\d+)@@/g, (m, i) => `<code>${esc(codes[i])}</code>`);
  }

  function mdToHtml(src, opts) {
    const prefix = (opts && opts.prefix) || '';
    const blocks = [];
    src = src.replace(/\r\n/g, '\n').replace(/```(\w*)\n([\s\S]*?)```/g, (m, lang, code) => { blocks.push({ lang, code: code.replace(/\n$/, '') }); return `\n@@CODE${blocks.length - 1}@@\n`; });
    const lines = src.split('\n'); let html = '';
    const bullet = /^\s*(?:[-*•])\s+(.*)$/, number = /^\s*\d+[.)]\s+(.*)$/;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]; let m;
      if (!line.trim()) continue;
      if ((m = line.match(/^@@CODE(\d+)@@$/))) { const b = blocks[+m[1]]; html += `<div class="code"><div class="code-bar"><span>${esc(b.lang || 'code')}</span></div><pre><code>${esc(b.code)}</code></pre></div>\n`; continue; }
      if ((m = line.match(/^\{\{youtube\s+([\w-]{6,})\}\}$/))) { html += `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="YouTube video" loading="lazy" allowfullscreen></iframe></div>\n`; continue; }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { const lv = Math.max(2, m[1].length); html += `<h${lv} id="${slugify(m[2])}">${inline(m[2], prefix)}</h${lv}>\n`; continue; }
      if (/^(-{3,}|\*{3,})\s*$/.test(line)) { html += '<hr>\n'; continue; }
      if (/^>\s?/.test(line)) { const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); i--; html += `<blockquote><p>${inline(q.join(' '), prefix)}</p></blockquote>\n`; continue; }
      if (bullet.test(line) || number.test(line)) {
        const ord = number.test(line) && !bullet.test(line), re = ord ? number : bullet, items = [];
        while (i < lines.length && re.test(lines[i])) items.push(lines[i++].match(re)[1]); i--;
        html += `<${ord ? 'ol' : 'ul'}>${items.map(x => `<li>${inline(x, prefix)}</li>`).join('')}</${ord ? 'ol' : 'ul'}>\n`; continue;
      }
      if ((m = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) { const u = m[2].startsWith('/') ? prefix + m[2].slice(1) : m[2]; html += `<figure><img src="${u}" alt="${esc(m[1])}" loading="lazy" decoding="async">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>\n`; continue; }
      html += `<p>${inline(line.trim(), prefix)}</p>\n`;      // every other line is its own paragraph
    }
    return html;
  }

  /* ---------- the entry stored in posts.json ---------- */
  function indexEntry(slug, p) {
    const e = { slug, title: p.title, date: p.date, summary: p.summary, tags: tagList(p.tags), minutes: minutes(p.body) };
    if (p.cover) e.cover = p.cover;
    return e;
  }

  /* ---------- fill writing/post-template.html ---------- */
  function renderPostPage(template, slug, p) {
    const url = `${SITE}/writing/${slug}/`;
    const tags = tagList(p.tags);
    const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.summary || p.title, datePublished: p.date, dateModified: p.date,
      author: { '@type': 'Person', name: AUTHOR, url: SITE + '/' }, image: SITE + '/' + (p.cover || 'images/og-image.jpg'), mainEntityOfPage: url, keywords: tags.join(', ') };
    const map = {
      TITLE: esc(p.title), DESC: esc(p.summary || p.title), SLUG: slug, URL: url,
      IMAGE: SITE + '/' + (p.cover || 'images/og-image.jpg'), DATE_ISO: p.date, DATE_HUMAN: fmtDate(p.date), MINUTES: String(minutes(p.body)),
      TAGS: tags.map(t => `<li>${esc(t)}</li>`).join(''), BODY: mdToHtml(p.body, { prefix: '../../' }),
      JSONLD: JSON.stringify(ld).replace(/</g, '\\u003c')
    };
    return template.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in map ? map[k] : m));
  }

  /* sitemap.xml for the whole site (home, Writing page and every published article) */
  function sitemapXml(idx) {
    const today = new Date().toISOString().slice(0, 10);
    const urls = [{ loc: SITE + '/', last: today, pr: '1.0' }, { loc: SITE + '/writing/', last: (idx[0] && idx[0].date) || today, pr: '0.8' }]
      .concat(idx.map(e => ({ loc: `${SITE}/writing/${e.slug}/`, last: e.date, pr: '0.7' })));
    const NL = String.fromCharCode(10);
    const rows = urls.map(u => ['  <url>', '    <loc>' + u.loc + '</loc>', '    <lastmod>' + u.last + '</lastmod>', '    <priority>' + u.pr + '</priority>', '  </url>'].join(NL));
    return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', rows.join(NL), '</urlset>', ''].join(NL);
  }

  return { SITE, sitemapXml, esc, slugify, fmtDate, minutes, parsePost, serializePost, tagList, mdToHtml, indexEntry, renderPostPage };
});
