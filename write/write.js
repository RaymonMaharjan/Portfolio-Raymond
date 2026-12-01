/* Write — a small in-browser editor. Publishing saves files to your GitHub repository
 * (one commit per action); Vercel then redeploys the site automatically.
 * Uses a personal access token that stays in this browser only. */
(() => {
  'use strict';
  const R = WritingRender;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const F = id => $('#f-' + id);
  const API = 'https://api.github.com';
  const toB64 = str => { const b = new TextEncoder().encode(str); let s = ''; b.forEach(x => (s += String.fromCharCode(x))); return btoa(s); };
  const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const today = () => new Date().toISOString().slice(0, 10);

  let token = '', cfg = { owner: 'RaymonMaharjan', repo: 'Portfolio-Raymond', branch: 'main' };
  try { token = localStorage.getItem('write.token') || ''; cfg = Object.assign(cfg, JSON.parse(localStorage.getItem('write.cfg') || '{}')); } catch (e) {}
  let posts = [];       // {slug,title,date,draft,hasHtml}
  let current = null;   // {slug,isNew,hasHtml,cover}
  let dirty = false;

  const toast = $('#toast');
  const say = (m, ms = 2600) => { toast.textContent = m; toast.classList.add('show'); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('show'), ms); };
  const busy = (on, label) => { const b = $('#busy'); b.hidden = !on; if (label) b.textContent = label; };

  /* ---------- GitHub helpers ---------- */
  async function gh(path, opts = {}) {
    const r = await fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) } });
    if (!r.ok) { let msg = r.status; try { msg = (await r.json()).message || msg; } catch (e) {} const err = new Error(msg); err.status = r.status; throw err; }
    return r.status === 204 ? null : r.json();
  }
  const repo = p => `/repos/${cfg.owner}/${cfg.repo}${p}`;
  const getText = async p => { const f = await gh(repo(`/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${cfg.branch}&t=${Date.now()}`)); return fromB64(f.content); };

  /* One commit for any number of files (so Vercel deploys once). change = {path, content|b64} or {path, delete:true} */
  async function commit(changes, message) {
    const ref = await gh(repo(`/git/ref/heads/${cfg.branch}`));
    const head = ref.object.sha;
    const base = (await gh(repo(`/git/commits/${head}`))).tree.sha;
    const tree = [];
    for (const c of changes) {
      if (c.delete) { tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); continue; }
      const blob = await gh(repo('/git/blobs'), { method: 'POST', body: JSON.stringify({ content: c.b64 || toB64(c.content), encoding: 'base64' }) });
      tree.push({ path: c.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const t = await gh(repo('/git/trees'), { method: 'POST', body: JSON.stringify({ base_tree: base, tree }) });
    const nc = await gh(repo('/git/commits'), { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [head] }) });
    await gh(repo(`/git/refs/heads/${cfg.branch}`), { method: 'PATCH', body: JSON.stringify({ sha: nc.sha }) });
  }
  const readIndex = async () => { try { return JSON.parse(await getText('writing/posts.json')); } catch (e) { return []; } };
  const writeIndex = idx => ({ path: 'writing/posts.json', content: JSON.stringify(idx.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)), null, 2) + '\n' });
  const sitemapChange = idx => ({ path: 'sitemap.xml', content: R.sitemapXml(idx) });
  const template = async () => (await fetch('../writing/post-template.html', { cache: 'no-store' })).text();

  /* ---------- sign in ---------- */
  $('#owner').value = cfg.owner; $('#repo').value = cfg.repo;
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    token = $('#token').value.trim(); cfg.owner = $('#owner').value.trim(); cfg.repo = $('#repo').value.trim();
    $('#loginErr').textContent = ''; busy(true, 'Checking…');
    try {
      const r = await gh(repo(''));
      if (r.permissions && r.permissions.push === false) throw new Error('This token can read the repository but not write to it. Set “Contents” to “Read and write”.');
      cfg.branch = r.default_branch || 'main';
      localStorage.setItem('write.token', token); localStorage.setItem('write.cfg', JSON.stringify(cfg));
      await start();
    } catch (err) {
      token = '';
      $('#loginErr').textContent = err.status === 401 ? 'GitHub did not accept that token. Please copy it again.' : err.status === 404 ? 'Repository not found. Check the username and repository name, and that the token has access to it.' : String(err.message);
    } finally { busy(false); }
  });
  $('#signOut').addEventListener('click', () => { if (dirty && !confirm('You have unsaved changes. Sign out anyway?')) return; localStorage.removeItem('write.token'); location.reload(); });
  async function start() { $('#login').hidden = true; $('#app').hidden = false; $('#repoName').textContent = `${cfg.owner}/${cfg.repo}`; await loadPosts(); showWelcome(); }

  /* ---------- your articles ---------- */
  async function loadPosts() {
    busy(true, 'Loading your articles…');
    try {
      const tree = await gh(repo(`/git/trees/${cfg.branch}?recursive=1`));
      const md = tree.tree.filter(t => t.type === 'blob' && /^writing\/[^/]+\/post\.md$/.test(t.path));
      const html = new Set(tree.tree.filter(t => /^writing\/[^/]+\/index\.html$/.test(t.path)).map(t => t.path.split('/')[1]));
      posts = await Promise.all(md.slice(0, 80).map(async f => {
        const slug = f.path.split('/')[1]; const base = { slug, title: slug, date: '', draft: false, hasHtml: html.has(slug) };
        try { const p = R.parsePost(await getText(f.path)); return Object.assign(base, { title: p.title || slug, date: p.date, draft: p.draft }); } catch (e) { return base; }
      }));
      posts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      renderList();
    } catch (err) { say('Could not load articles: ' + err.message, 5000); } finally { busy(false); }
  }
  function renderList() {
    const el = $('#postList');
    el.innerHTML = posts.length ? posts.map(p => `<button class="pitem${current && current.slug === p.slug ? ' on' : ''}" data-slug="${R.esc(p.slug)}"><b>${R.esc(p.title)}</b><small>${R.esc(p.date)}${p.draft ? ' · Draft' : ''}</small></button>`).join('') : '<p class="muted">No articles yet.</p>';
    $$('.pitem', el).forEach(b => b.addEventListener('click', () => openPost(b.dataset.slug)));
  }

  /* ---------- editor ---------- */
  const guard = () => !dirty || confirm('You have unsaved changes. Leave without saving?');
  function showWelcome() { $('#welcome').hidden = false; $('#editor').hidden = true; current = null; dirty = false; renderList(); }
  function newPost() {
    if (!guard()) return;
    current = { slug: '', isNew: true, hasHtml: false, cover: '' };
    fill({ title: '', date: today(), summary: '', tags: '', draft: false, body: '' }, '');
    try { const d = JSON.parse(localStorage.getItem('write.draft') || 'null'); if (d && confirm('Restore the unsaved article you were writing last time?')) fill(d.p, d.slug); } catch (e) {}
  }
  async function openPost(slug) {
    if (!guard()) return;
    busy(true, 'Opening…');
    try {
      const p = R.parsePost(await getText(`writing/${slug}/post.md`));
      current = { slug, isNew: false, hasHtml: (posts.find(x => x.slug === slug) || {}).hasHtml, cover: p.cover };
      fill(p, slug);
    } catch (err) { say('Could not open: ' + err.message, 5000); } finally { busy(false); }
  }
  function fill(p, slug) {
    $('#welcome').hidden = true; $('#editor').hidden = false;
    F('title').value = p.title; F('date').value = p.date || today(); F('summary').value = p.summary; F('tags').value = p.tags; F('body').value = p.body;
    F('slug').value = slug; F('slug').disabled = !current.isNew; F('slug').dataset.auto = current.isNew && !slug ? '1' : '';
    $('#delete').hidden = current.isNew; $('#editTitle').textContent = current.isNew ? 'New article' : 'Edit article';
    $('#liveLink').hidden = true; preview(); dirty = false; renderList(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const collect = () => ({ title: F('title').value.trim(), date: F('date').value || today(), summary: F('summary').value.trim(), tags: F('tags').value.trim(), cover: current ? current.cover : '', draft: false, body: F('body').value });
  function preview() {
    const p = collect();
    $('#preview').innerHTML = `<h1 class="pv-title">${R.esc(p.title || 'Your title')}</h1>${p.summary ? `<p class="post-lead">${R.esc(p.summary)}</p>` : ''}` + (p.body.trim() ? R.mdToHtml(p.body, { prefix: '../' }) : '<p><em>Start writing on the left…</em></p>');
    const w = (p.body.match(/\S+/g) || []).length; $('#count').textContent = `${w} words · ${R.minutes(p.body)} min read`;
  }
  function touch() {
    dirty = true; preview();
    if (F('slug').dataset.auto) F('slug').value = R.slugify(F('title').value);
    if (current && current.isNew) try { localStorage.setItem('write.draft', JSON.stringify({ p: collect(), slug: F('slug').value })); } catch (e) {}
  }
  ['title', 'date', 'summary', 'tags', 'body'].forEach(id => F(id).addEventListener('input', touch));
  F('slug').addEventListener('input', () => { F('slug').dataset.auto = ''; F('slug').value = R.slugify(F('slug').value); dirty = true; });
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  $('#newPost').addEventListener('click', newPost); $('#newPost2').addEventListener('click', newPost);
  $$('.mtab').forEach(b => b.addEventListener('click', () => { $$('.mtab').forEach(x => x.classList.toggle('on', x === b)); $('#split').dataset.view = b.dataset.view; }));

  /* toolbar */
  function wrap(a, b = a, ph = 'text') { const t = F('body'), s = t.selectionStart, e = t.selectionEnd, sel = t.value.slice(s, e) || ph; t.setRangeText(a + sel + b, s, e, 'select'); t.focus(); t.setSelectionRange(s + a.length, s + a.length + sel.length); touch(); }
  function lineStart(prefix) { const t = F('body'), s = t.selectionStart, ls = t.value.lastIndexOf('\n', s - 1) + 1; t.setRangeText(prefix, ls, ls, 'end'); t.focus(); touch(); }
  const tools = {
    h2: () => lineStart('## '), bold: () => wrap('**'), italic: () => wrap('*'), ul: () => lineStart('- '), ol: () => lineStart('1. '), quote: () => lineStart('> '),
    link: () => { const u = prompt('Paste the link address (https://…)'); if (u) wrap('[', `](${u})`, 'link text'); },
    video: () => { const u = prompt('Paste the YouTube link'); if (!u) return; const m = u.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{6,})/) || u.match(/^([\w-]{11})$/); if (!m) return say('That does not look like a YouTube link.'); wrap('\n{{youtube ' + m[1] + '}}\n', '', ''); },
    image: () => $('#imgFile').click()
  };
  $$('[data-tool]').forEach(b => b.addEventListener('click', () => tools[b.dataset.tool]()));

  /* images: resized in the browser, saved to images/writing/ */
  async function prepare(file) {
    if (/svg|gif/.test(file.type)) return { blob: file, ext: file.type.includes('svg') ? 'svg' : 'gif' };
    const bmp = await createImageBitmap(file), sc = Math.min(1, 1600 / bmp.width);
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    let blob = await new Promise(r => c.toBlob(r, 'image/webp', .82)), ext = 'webp';
    if (!blob || blob.type !== 'image/webp') { blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); ext = 'jpg'; }
    return { blob, ext };
  }
  $('#imgFile').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    busy(true, 'Uploading image…');
    try {
      const { blob, ext } = await prepare(f); const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      const path = `images/writing/${today()}-${R.slugify(f.name.replace(/\.\w+$/, ''))}.${ext}`;
      await commit([{ path, b64: btoa(s) }], 'Add article image ' + path.split('/').pop());
      const cap = prompt('Describe the picture (shown as a caption, optional)') || '';
      wrap(`\n![${cap}](/${path})\n`, '', ''); say('Image added');
    } catch (err) { say('Upload failed: ' + err.message, 5000); } finally { busy(false); }
  });

  /* ---------- publish / draft / delete / rebuild ---------- */
  async function save(asDraft) {
    const p = collect(); p.draft = asDraft;
    if (!p.title) return say('Please give your article a title.');
    if (!p.body.trim()) return say('The article is empty. Write something first.');
    const slug = current.isNew ? (F('slug').value || R.slugify(p.title)) : current.slug;
    if (current.isNew && posts.some(x => x.slug === slug)) return say('An article with this web address already exists. Change the web address under “More options”.', 5000);
    busy(true, asDraft ? 'Saving draft…' : 'Publishing…');
    try {
      const changes = [{ path: `writing/${slug}/post.md`, content: R.serializePost(p) }];
      let idx = (await readIndex()).filter(e => e.slug !== slug);
      if (!asDraft) { changes.push({ path: `writing/${slug}/index.html`, content: R.renderPostPage(await template(), slug, p) }); idx.push(R.indexEntry(slug, p)); }
      else if (current.hasHtml) changes.push({ path: `writing/${slug}/index.html`, delete: true });
      changes.push(writeIndex(idx), sitemapChange(idx));
      await commit(changes, `${asDraft ? 'Draft' : current.isNew ? 'Publish' : 'Update'}: ${p.title}`);
      current = { slug, isNew: false, hasHtml: !asDraft, cover: p.cover }; F('slug').disabled = true; $('#delete').hidden = false; $('#editTitle').textContent = 'Edit article';
      try { localStorage.removeItem('write.draft'); } catch (e) {} dirty = false;
      const a = $('#liveLink'); a.hidden = asDraft; a.href = `${location.origin}/writing/${slug}/`;
      a.textContent = `✓ Published! It will be live in about a minute at ${location.origin}/writing/${slug}/`;
      say(asDraft ? 'Draft saved (not visible on your site)' : 'Published! Your site updates in about a minute.', 4500);
      await loadPosts();
    } catch (err) { say(err.status === 409 || err.status === 422 ? 'Something changed while saving. Reload the page and try again.' : 'Could not save: ' + err.message, 6000); }
    finally { busy(false); }
  }
  $('#publish').addEventListener('click', () => save(false));
  $('#saveDraft').addEventListener('click', () => save(true));
  $('#delete').addEventListener('click', async () => {
    if (!current || current.isNew || !confirm('Delete this article permanently? It will disappear from your site.')) return;
    busy(true, 'Deleting…');
    try {
      const idx = (await readIndex()).filter(e => e.slug !== current.slug);
      const changes = [{ path: `writing/${current.slug}/post.md`, delete: true }, writeIndex(idx), sitemapChange(idx)];
      if (current.hasHtml) changes.push({ path: `writing/${current.slug}/index.html`, delete: true });
      await commit(changes, 'Delete article: ' + F('title').value); dirty = false; say('Article deleted'); await loadPosts(); showWelcome();
    } catch (err) { say('Could not delete: ' + err.message, 5000); } finally { busy(false); }
  });
  $('#rebuild').addEventListener('click', async () => {
    if (!confirm('Rebuild every published article with the current design?')) return;
    busy(true, 'Rebuilding…');
    try {
      const tpl = await template(), changes = [], idx = [];
      for (const x of posts.filter(x => !x.draft)) { const p = R.parsePost(await getText(`writing/${x.slug}/post.md`)); changes.push({ path: `writing/${x.slug}/index.html`, content: R.renderPostPage(tpl, x.slug, p) }); idx.push(R.indexEntry(x.slug, p)); }
      changes.push(writeIndex(idx), sitemapChange(idx)); await commit(changes, 'Rebuild all articles'); say('Rebuilt ' + idx.length + ' article(s)');
    } catch (err) { say('Could not rebuild: ' + err.message, 5000); } finally { busy(false); }
  });

  $('#theme').addEventListener('click', () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('theme', n); } catch (e) {} });
  window.__writeReady = true;
  if (token) { busy(true, 'Signing in…'); gh(repo('')).then(start).catch(err => { token = ''; try { localStorage.removeItem('write.token'); } catch (e) {} $('#loginErr').textContent = 'Your saved sign-in did not work (' + err.message + '). Please paste a new token.'; }).finally(() => busy(false)); }
})();
