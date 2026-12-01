/* Writing: renders post cards from posts.json (home page strip + Writing page + "More writing"),
 * plus the small bits the article pages need (theme, menu, progress bar, share). Vanilla JS. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const root = document.documentElement;
  const page = document.body.classList.contains('writing-page');

  /* ---------- cards ---------- */
  const palette = slug => 'g' + (1 + ([...slug].reduce((a, c) => a + c.charCodeAt(0), 0) % 4));
  const cover = (p, base) => p.cover
    ? `<img src="${esc(base + '../' + p.cover)}" alt="" loading="lazy" decoding="async">`
    : '<span class="pc-om" aria-hidden="true" lang="sa">ॐ</span>';
  const card = (p, base) => `<article class="post-card" data-text="${esc((p.title + ' ' + p.summary + ' ' + p.tags.join(' ')).toLowerCase())}" data-tags="${esc(p.tags.join('|').toLowerCase())}">
  <a href="${esc(base + p.slug)}/">
    <div class="pc-cover ${palette(p.slug)}">${cover(p, base)}${p.tags[0] ? `<span class="pc-tag">${esc(p.tags[0])}</span>` : ''}</div>
    <div class="pc-body">
      <div class="pc-meta"><time datetime="${p.date}">${fmt(p.date)}</time><span aria-hidden="true">·</span><span>${p.minutes} min read</span></div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.summary)}</p>
      <span class="pc-more">Read article →</span>
    </div>
  </a>
</article>`;
  const feature = (p, base) => `<article class="post-feature" data-feature>
  <a href="${esc(base + p.slug)}/">
    <div class="pc-cover ${palette(p.slug)}">${cover(p, base)}${p.tags[0] ? `<span class="pc-tag">${esc(p.tags[0])}</span>` : ''}</div>
    <div class="pf-body">
      <span class="pf-kicker">Latest article</span>
      <h2>${esc(p.title)}</h2>
      <p>${esc(p.summary)}</p>
      <div class="pc-meta"><time datetime="${p.date}">${fmt(p.date)}</time><span aria-hidden="true">·</span><span>${p.minutes} min read</span></div>
      <span class="btn small">Read article →</span>
    </div>
  </a>
</article>`;

  async function load(box) {
    const url = box.dataset.json;
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      let posts = await res.json();
      if (box.dataset.exclude) posts = posts.filter(p => p.slug !== box.dataset.exclude);
      const limit = +box.dataset.posts || 0;
      if (limit) posts = posts.slice(0, limit);
      const base = box.dataset.base || '';
      if (!posts.length) { box.innerHTML = box.hasAttribute('data-keep-empty') ? '<p class="w-empty">No articles yet. Check back soon.</p>' : ''; return posts; }
      if (box.hasAttribute('data-featured')) {
        box.insertAdjacentHTML('beforebegin', feature(posts[0], base));
        box.innerHTML = posts.slice(1).map(p => card(p, base)).join('');
      } else box.innerHTML = posts.map(p => card(p, base)).join('');
      box.dataset.count = $$('.post-card', box).length;
      return posts;
    } catch (e) { return null; }
  }

  const boxes = $$('[data-posts]');
  boxes.forEach(box => {
    const go = () => load(box).then(posts => { if (posts) initFilters(box, posts); });
    if ('IntersectionObserver' in window && box.hasAttribute('data-lazy')) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '700px 0px' });
      io.observe(box);
    } else go();
  });

  /* ---------- search + topic chips (Writing page only) ---------- */
  function initFilters(box, posts) {
    const q = $('#q'); if (!q || !posts.length) return;
    const chipsBox = $('#chips'), count = $('#count'), none = $('#none');
    const tags = [...new Set(posts.flatMap(p => p.tags))].sort((a, b) => a.localeCompare(b));
    let tag = '';
    if (chipsBox && tags.length) {
      chipsBox.innerHTML = `<button class="chip" type="button" data-tag="" aria-pressed="true">All topics</button>` + tags.map(t => `<button class="chip" type="button" data-tag="${esc(t.toLowerCase())}" aria-pressed="false">${esc(t)}</button>`).join('');
      chipsBox.addEventListener('click', e => {
        const b = e.target.closest('.chip'); if (!b) return;
        tag = b.dataset.tag; $$('.chip', chipsBox).forEach(c => c.setAttribute('aria-pressed', String(c === b))); apply();
      });
    }
    const feat = $('[data-feature]');
    const apply = () => {
      const term = q.value.trim().toLowerCase(); let shown = 0;
      $$('.post-card', box).forEach(c => { const ok = (!term || c.dataset.text.includes(term)) && (!tag || c.dataset.tags.split('|').includes(tag)); c.hidden = !ok; if (ok) shown++; });
      const featOk = feat && !term && !tag; if (feat) feat.hidden = !!(term || tag);
      const total = shown + (featOk ? 1 : 0);
      if (count) count.textContent = (term || tag) ? `${shown} article${shown === 1 ? '' : 's'} found` : `${posts.length} article${posts.length === 1 ? '' : 's'}`;
      if (none) none.hidden = !(term || tag) || total > 0;
    };
    q.addEventListener('input', apply); apply();
  }

  if (!page) return;

  /* ---------- article-page extras ---------- */
  const toast = $('#toast');
  const say = m => { toast.textContent = m; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2200); };
  const themeBtn = $('#theme');
  const syncTheme = () => themeBtn.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to day theme' : 'Switch to night theme');
  syncTheme();
  themeBtn.addEventListener('click', () => {
    const n = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = n; syncTheme();
    try { localStorage.setItem('theme', n); } catch (e) {}
  });
  const burger = $('#burger'), menu = $('#menu');
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', String(menu.classList.toggle('open'))));
  addEventListener('keydown', e => { if (e.key === 'Escape') { menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });

  const bar = $('#progress'), nav = $('#nav'); let max = 1, tick = false;
  const measure = () => { max = Math.max(1, root.scrollHeight - innerHeight); };
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body); else addEventListener('load', measure);
  addEventListener('resize', measure);
  addEventListener('scroll', () => { if (tick) return; tick = true; requestAnimationFrame(() => { bar.style.transform = `scaleX(${Math.min(1, scrollY / max)})`; nav.classList.toggle('scrolled', scrollY > 20); tick = false; }); }, { passive: true });

  const copy = $('#copyLink');
  if (copy) copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(copy.dataset.url); say('Link copied'); } catch (e) { say(copy.dataset.url); } });
  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
})();
