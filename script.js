/* Raymond Maharjan — portfolio behaviour (vanilla JS, no dependencies).
 * Everything here is progressive enhancement: the page is fully readable without it. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const EMAIL = 'raymonmaharjan4@gmail.com';
  // run decorative work when the browser is idle so it never competes with first paint
  const idle = cb => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 250));

  /* ---------- toast (announced politely to screen readers) ---------- */
  const toast = $('#toast');
  let toastTimer;
  const say = (msg, ms = 2400) => {
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
  };

  /* ---------- theme (light by default, remembers the choice) ---------- */
  const themeBtn = $('#theme');
  const syncThemeLabel = () => themeBtn.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to day theme' : 'Switch to night theme');
  syncThemeLabel();
  themeBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next; syncThemeLabel();
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  /* ---------- start looping decorative animations once the page is loaded and idle ---------- */
  const startAnims = () => idle(() => setTimeout(() => root.classList.add('anim-on'), 800));
  if (document.readyState === 'complete') startAnims(); else addEventListener('load', startAnims, { once: true });

  /* ---------- mandala petals around the portrait ---------- */
  const petals = $('#petals');
  if (petals) idle(() => {
    let d = '';
    for (let i = 0; i < 12; i++) d += `<ellipse cx="200" cy="48" rx="15" ry="38" transform="rotate(${i * 30} 200 200)"/>`;
    for (let i = 0; i < 12; i++) d += `<circle cx="200" cy="108" r="3" transform="rotate(${i * 30 + 15} 200 200)"/>`;
    petals.innerHTML = d;
  });

  /* ---------- self-hosted tech logos inside every skill/tech chip ---------- */
  const ICONS = {
    'react.js': ['react'], 'next.js': ['nextjs', 1], 'node.js': ['nodejs'], 'express.js': ['express', 1], 'mongodb': ['mongodb'],
    'django': ['django', 1], 'python': ['python'], 'javascript': ['javascript'], 'c': ['c'], 'c++': ['cplusplus'],
    'postgresql': ['postgresql'], 'mysql': ['mysql'], 'html': ['html5'], 'html5': ['html5'], 'css': ['css3'], 'css3': ['css3'],
    'tailwind css': ['tailwindcss'], 'bootstrap': ['bootstrap'], 'git': ['git'], 'github': ['github', 1], 'vercel': ['vercel', 1],
    'tensorflow': ['tensorflow'], 'opencv': ['opencv'], 'php': ['php'], 'redis': ['redis']
  };
  // injected in small time-sliced batches (~10 ms each) so no single task blocks the main thread
  const chips = $$('.stack li');
  let ci = 0;
  const addIcons = () => {
    const t0 = performance.now();
    while (ci < chips.length && performance.now() - t0 < 10) {
      const li = chips[ci++];
      const hit = ICONS[li.textContent.trim().toLowerCase()];
      if (!hit) continue;
      const img = new Image(16, 16);
      img.src = `images/tech/${hit[0]}.svg`; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      if (hit[1]) img.className = 'mono';          // dark logos get inverted in night mode
      img.onerror = () => img.remove();
      li.prepend(img);
    }
    if (ci < chips.length) setTimeout(addIcons, 16);
  };
  idle(addIcons);

  /* ---------- mobile menu ---------- */
  const burger = $('#burger'), menu = $('#menu');
  const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });
  document.addEventListener('click', e => { if (menu.classList.contains('open') && !e.target.closest('#nav')) setMenu(false); });

  /* ---------- scroll progress + nav shadow (rAF-throttled; layout read only on resize) ---------- */
  const bar = $('#progress'), nav = $('#nav');
  let maxScroll = 1, ticking = false;
  const measure = () => { maxScroll = Math.max(1, root.scrollHeight - innerHeight); };
  const paint = () => {
    const y = scrollY;
    bar.style.transform = `scaleX(${Math.min(1, y / maxScroll)})`;
    nav.classList.toggle('scrolled', y > 20);
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
  // ResizeObserver callbacks run after layout, so measuring here never forces a synchronous reflow
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body); else addEventListener('load', measure);
  addEventListener('resize', measure);

  /* ---------- active section in the nav ---------- */
  const links = $$('#menu a');
  if (hasIO) {
    const spy = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(l => { if (l.getAttribute('href') === '#' + e.target.id) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => spy.observe(s));
  }

  /* ---------- reveal on scroll (content is visible by default; this only adds the animation) ---------- */
  const revealEls = $$('.reveal');
  if (!hasIO || reduced) revealEls.forEach(el => el.classList.add('in'));
  else {
    const rev = new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }), { threshold: .12 });
    revealEls.forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; rev.observe(el); });
  }

  /* ---------- hero typing effect (static text is the no-JS fallback) ---------- */
  const typed = $('#typed');
  if (typed && !reduced) {
    const words = ['Computer Engineer & Full Stack Developer', 'MERN & Django Developer', 'Applied ML Developer', 'Lecturer & Mentor'];
    const sr = document.createElement('span');                // screen readers get one stable phrase instead of the animation
    sr.className = 'sr-only'; sr.textContent = 'Computer Engineer and Full Stack Developer';
    typed.before(sr); typed.setAttribute('aria-hidden', 'true');
    let w = 0, c = words[0].length, del = true;
    const tick = () => {
      const word = words[w];
      typed.textContent = word.slice(0, c);
      if (!del && c === word.length) { del = true; return setTimeout(tick, 1800); }
      if (del && c === 0) { del = false; w = (w + 1) % words.length; }
      c += del ? -1 : 1;
      setTimeout(tick, del ? 38 : 80);
    };
    idle(() => setTimeout(tick, 1800));
  }

  /* ---------- stat counters: real numbers are already in the HTML; we only animate them ---------- */
  const counters = $$('[data-count]');
  if (counters.length && hasIO && !reduced) {
    const fmt = (el, v) => (el.dataset.decimals ? v.toFixed(+el.dataset.decimals) : Math.round(v)) + (el.dataset.suffix || '');
    counters.forEach(el => { el.setAttribute('aria-label', el.textContent); el.textContent = fmt(el, 0); });
    const cnt = new IntersectionObserver((es, o) => es.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = 1400;
      const step = t => {
        const p = Math.min((t - t0) / dur, 1);
        el.textContent = fmt(el, end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step); o.unobserve(el);
    }), { threshold: .6 });
    counters.forEach(el => cnt.observe(el));
  }

  /* ---------- experience filter (toggle buttons) ---------- */
  const filters = $$('.tab[data-filter]');
  filters.forEach(tab => tab.addEventListener('click', () => {
    filters.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
    const f = tab.dataset.filter;
    $$('.t-item').forEach(i => i.classList.toggle('hide', f !== 'all' && i.dataset.type !== f));
  }));

  /* ---------- links still pointing at "#TODO-…" are shown as "coming soon" ---------- */
  $$('a[href^="#TODO"]').forEach(a => {
    a.classList.add('is-todo'); a.setAttribute('aria-disabled', 'true'); a.title = 'Link coming soon';
    a.removeAttribute('target'); a.removeAttribute('rel');
    a.addEventListener('click', e => { e.preventDefault(); say('This link is coming soon'); });
  });

  /* ---------- hero parallax (pointer devices only) ---------- */
  if (!reduced && matchMedia('(hover:hover)').matches) {
    const items = $$('[data-depth]');
    let raf = 0;
    addEventListener('mousemove', e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
        items.forEach(c => { const d = +c.dataset.depth; c.style.transform = `translate(${x * d}px,${y * d}px)`; });
      });
    }, { passive: true });
  }

  /* ---------- copy email ---------- */
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(EMAIL); say('Email address copied'); }
    catch (e) { say('Copy failed. Email: ' + EMAIL, 4000); }
  });

  /* ---------- contact form (Formspree) ---------- */
  const form = $('#form'), status = $('#status'), sendBtn = $('#send-btn'), sendLabel = $('.btn-label', sendBtn);
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const fields = [
    { el: $('#f-name'), err: $('#e-name'), msg: 'Please enter your name (at least 2 characters).', ok: v => v.length >= 2 },
    { el: $('#f-email'), err: $('#e-email'), msg: 'Please enter a valid email address.', ok: v => EMAIL_RE.test(v) },
    { el: $('#f-msg'), err: $('#e-msg'), msg: 'Please write a message (at least 10 characters).', ok: v => v.length >= 10 }
  ];
  const checkField = f => {
    const bad = !f.ok(f.el.value.trim());          // explicit rules: native minlength only fires on user typing
    f.el.setAttribute('aria-invalid', String(bad)); f.err.textContent = bad ? f.msg : '';
    return !bad;
  };
  const setStatus = (kind, text) => { status.className = 'form-status' + (kind ? ' ' + kind : ''); status.textContent = text; };
  fields.forEach(f => {
    f.el.addEventListener('blur', () => { if (f.el.value) checkField(f); });
    f.el.addEventListener('input', () => { if (f.el.getAttribute('aria-invalid') === 'true') checkField(f); });
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    setStatus('', '');
    if (form.elements._gotcha && form.elements._gotcha.value) { setStatus('ok', 'Thank you! Your message has been sent.'); return; }   // honeypot tripped: pretend success, send nothing
    const results = fields.map(checkField);
    if (results.includes(false)) { fields[results.indexOf(false)].el.focus(); setStatus('fail', 'Please fix the highlighted fields and try again.'); return; }

    const endpoint = form.getAttribute('action');
    if (/FORMSPREE_FORM_ID/.test(endpoint)) { setStatus('fail', `The contact form is not connected yet. Please email me directly at ${EMAIL}.`); return; }

    sendBtn.disabled = true; form.setAttribute('aria-busy', 'true'); sendLabel.textContent = 'Sending…';
    const spin = document.createElement('span'); spin.className = 'spinner'; spin.setAttribute('aria-hidden', 'true'); sendBtn.prepend(spin);
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))), signal: ctl.signal });
      if (res.ok) {
        form.reset(); fields.forEach(f => f.el.removeAttribute('aria-invalid'));
        setStatus('ok', 'Thank you! Your message has been sent. I will reply by email soon.');
      } else {
        let detail = ''; try { const d = await res.json(); detail = (d.errors || []).map(x => x.message).join(' '); } catch (err) {}
        setStatus('fail', `Sorry, that did not go through${detail ? ' (' + detail + ')' : ''}. Please try again or email ${EMAIL}.`);
      }
    } catch (err) {
      setStatus('fail', `Could not reach the server. Please check your connection, or email ${EMAIL}.`);
    } finally {
      clearTimeout(timer); sendBtn.disabled = false; form.removeAttribute('aria-busy'); sendLabel.textContent = 'Send message'; spin.remove();
    }
  });

  /* ---------- "Writing" strip: load its script only when the section is about to be seen ---------- */
  const writingBox = $('[data-posts][data-lazy]');
  if (writingBox) {
    const loadWriting = () => { const s = document.createElement('script'); s.src = 'writing/writing.js'; document.body.appendChild(s); };
    if (hasIO) {
      const wio = new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); loadWriting(); } }, { rootMargin: '700px 0px' });
      wio.observe(writingBox);
    } else loadWriting();
  }

  $('#year').textContent = new Date().getFullYear();

  /* ---------- drifting golden dust (light) / snow (night): lightweight, pauses when hidden ---------- */
  const cv = $('#dust');
  const saveData = navigator.connection && navigator.connection.saveData;
  if (cv && !reduced && !saveData) {
    const ctx = cv.getContext('2d');
    let W, H, pts = [], raf = 0;
    const make = () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2 + .6, v: Math.random() * .35 + .12, s: Math.random() * Math.PI * 2 });
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; pts = Array.from({ length: innerWidth < 700 ? 16 : Math.min(48, Math.floor(innerWidth / 30)) }, make); };
    const draw = t => {
      ctx.clearRect(0, 0, W, H);
      const dark = root.dataset.theme === 'dark';
      ctx.fillStyle = dark ? 'rgba(232,236,255,.6)' : 'rgba(230,140,40,.5)';
      pts.forEach(p => {
        p.y += dark ? p.v : -p.v * .6;
        p.x += Math.sin(t / 1800 + p.s) * .25;
        if (p.y < -5) p.y = H + 5; else if (p.y > H + 5) p.y = -5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      });
      raf = requestAnimationFrame(draw);
    };
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(draw); });
    idle(() => { size(); raf = requestAnimationFrame(draw); });
  }
})();
