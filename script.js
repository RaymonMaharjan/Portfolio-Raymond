(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Theme: light by default; remembers the visitor's choice */
  try { const t = localStorage.getItem('theme'); if (t === 'dark' || t === 'light') root.dataset.theme = t; } catch (e) {}
  $('#theme').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  /* Mandala petals around the portrait */
  const petals = $('#petals');
  if (petals) {
    let d = '';
    for (let i = 0; i < 12; i++) d += `<ellipse cx="200" cy="48" rx="15" ry="38" transform="rotate(${i * 30} 200 200)"/>`;
    for (let i = 0; i < 12; i++) d += `<circle cx="200" cy="108" r="3" transform="rotate(${i * 30 + 15} 200 200)"/>`;
    petals.innerHTML = d;
  }

  /* Tech logos (Devicon CDN) injected into every tech chip */
  const DI = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.15.1/icons/';
  const T = {
    'react.js':['react/react-original'],'next.js':['nextjs/nextjs-original',1],'node.js':['nodejs/nodejs-original'],'express.js':['express/express-original',1],
    'mongodb':['mongodb/mongodb-original'],'mongodb (mongoose)':['mongodb/mongodb-original'],'django':['django/django-plain',1],'python':['python/python-original'],
    'javascript':['javascript/javascript-original'],'c':['c/c-original'],'c++':['cplusplus/cplusplus-original'],'postgresql':['postgresql/postgresql-original'],
    'mysql':['mysql/mysql-original'],'sql':['mysql/mysql-original'],'html':['html5/html5-original'],'html5':['html5/html5-original'],'css':['css3/css3-original'],'css3':['css3/css3-original'],
    'tailwind css':['tailwindcss/tailwindcss-original'],'bootstrap':['bootstrap/bootstrap-original'],'git':['git/git-original'],'github':['github/github-original',1],
    'vercel':['vercel/vercel-original',1],'netlify':['netlify/netlify-original'],'tensorflow':['tensorflow/tensorflow-original'],'opencv':['opencv/opencv-original'],'php':['php/php-original']
  };
  $$('.stack span, #logoWall span').forEach(el => {
    const t = T[el.textContent.trim().toLowerCase()];
    if (!t) return;
    const img = new Image();
    img.src = DI + t[0] + '.svg'; img.alt = ''; img.loading = 'lazy';
    if (t[1]) img.className = 'mono';
    img.onerror = () => img.remove();
    el.prepend(img);
  });

  /* Mobile menu */
  const burger = $('#burger'), menu = $('#menu');
  const closeMenu = () => { menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); };
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', menu.classList.toggle('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', closeMenu));

  /* Scroll progress + nav shadow */
  const bar = $('#progress'), nav = $('#nav');
  const onScroll = () => {
    const h = document.documentElement;
    bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%';
    nav.classList.toggle('scrolled', h.scrollTop > 20);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* Active link */
  const links = $$('#menu a');
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => spy.observe(s));

  /* Reveal */
  const rev = new IntersectionObserver((es, o) => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); }
  }), { threshold: .12 });
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; rev.observe(el); });

  /* Typing */
  const words = ['Computer Engineer', 'Full Stack Developer', 'MERN & Django Developer', 'Lecturer & Mentor'];
  const typed = $('#typed');
  if (reduced) typed.textContent = words[0];
  else {
    let w = 0, c = 0, del = false;
    (function tick() {
      const word = words[w];
      typed.textContent = word.slice(0, c);
      if (!del && c === word.length) { del = true; return setTimeout(tick, 1700); }
      if (del && c === 0) { del = false; w = (w + 1) % words.length; }
      c += del ? -1 : 1;
      setTimeout(tick, del ? 38 : 80);
    })();
  }

  /* Count-up */
  const cnt = new IntersectionObserver((es, o) => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, end = +el.dataset.count, d = +(el.dataset.decimals || 0), suf = el.dataset.suffix || '';
    const t0 = performance.now(), dur = 1400;
    const step = t => {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = (end * (1 - Math.pow(1 - p, 3))).toFixed(d) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    reduced ? el.textContent = end.toFixed(d) + suf : requestAnimationFrame(step);
    o.unobserve(el);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cnt.observe(el));

  /* Experience filter */
  $$('.tab[data-filter]').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab[data-filter]').forEach(t => t.classList.toggle('active', t === tab));
    const f = tab.dataset.filter;
    $$('.t-item').forEach(i => i.classList.toggle('hide', f !== 'all' && i.dataset.type !== f));
  }));

  /* Project filter */
  $$('.tab[data-pf]').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab[data-pf]').forEach(t => t.classList.toggle('active', t === tab));
    const f = tab.dataset.pf;
    const items = $$('.project');
    items.forEach(p => p.classList.toggle('hide', f !== 'all' && p.dataset.cat !== f));
    const first = items.find(p => !p.classList.contains('hide'));
    items.forEach(p => p.classList.toggle('featured', p === first && f === 'all' ? true : (f !== 'all' && p === first)));
  }));

  /* Project details dialog */
  const dlg = $('#dlg'), body = $('#dlgbody');
  $$('[data-open]').forEach(btn => btn.addEventListener('click', () => {
    const p = btn.closest('.project');
    body.innerHTML = `<h4>${$('h4', p).textContent}</h4><p class="sub">${$('.sub', p).textContent}</p><div class="stack">${$('.stack', p).innerHTML}</div>${$('.details', p).innerHTML}`;
    dlg.showModal();
  }));
  $('#dlgx').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* Tilt + spotlight, mouse parallax */
  if (!reduced && matchMedia('(hover:hover)').matches) {
    $$('.tilt').forEach(card => {
      card.addEventListener('mousemove', e => {
        const r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        card.style.setProperty('--mx', x + 'px'); card.style.setProperty('--my', y + 'px');
        card.style.transform = `perspective(900px) rotateX(${(y / r.height - .5) * -4}deg) rotateY(${(x / r.width - .5) * 4}deg)`;
      });
      card.addEventListener('mouseleave', () => card.style.transform = '');
    });
    const cards = $$('[data-depth]');
    addEventListener('mousemove', e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      cards.forEach(c => { const d = +c.dataset.depth; c.style.transform = `translate(${x * d}px,${y * d}px)`; });
    });
  }

  /* Copy email + toast */
  const toast = $('#toast');
  const say = m => { toast.textContent = m; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2200); };
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('raymonmaharjan4@gmail.com'); say('Email copied'); }
    catch (e) { say('Press Ctrl+C to copy: raymonmaharjan4@gmail.com'); }
  });

  /* Contact form → mailto */
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const msg = `${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`;
    location.href = `mailto:raymonmaharjan4@gmail.com?subject=${encodeURIComponent('Portfolio enquiry from ' + f.get('name'))}&body=${encodeURIComponent(msg)}`;
    say('Opening your email app…');
  });

  $('#year').textContent = new Date().getFullYear();

  /* Drifting golden dust (light) / snow (night) */
  const cv = $('#dust'), ctx = cv.getContext('2d');
  if (!reduced) {
    let W, H, pts = [];
    const make = () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2 + .6, v: Math.random() * .35 + .12, s: Math.random() * Math.PI * 2 });
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; pts = Array.from({ length: Math.min(55, Math.floor(W / 28)) }, make); };
    addEventListener('resize', size); size();
    (function draw(t = 0) {
      ctx.clearRect(0, 0, W, H);
      const dark = root.dataset.theme === 'dark';
      pts.forEach(p => {
        p.y += dark ? p.v : -p.v * .6;
        p.x += Math.sin(t / 1800 + p.s) * .25;
        if (p.y < -5) p.y = H + 5; if (p.y > H + 5) p.y = -5;
        ctx.fillStyle = dark ? 'rgba(232,236,255,.6)' : 'rgba(230,140,40,.5)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      });
      requestAnimationFrame(draw);
    })();
  }
})();
