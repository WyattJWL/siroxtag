/* M13 RP — la ville. Canvas fait main, aucune bibliothèque, aucun traceur. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  /* ---------- la ville : générée une fois, toujours la même ---------- */
  let seed = 13;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const W = 2600, H = 1800, PIN = [1300, 820];
  const segs = [];  // { pts, w, a, len, road }
  const add = (pts, w, a, road = true) => {
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (len > 8) segs.push({ pts, w, a, len, road });
  };
  function district(cx, cy, w, h, ang, step, gap) {
    const c = Math.cos(ang), s = Math.sin(ang), P = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
    for (const axis of [0, 1]) {
      const span = axis ? w : h, other = axis ? h : w;
      for (let u = -span / 2; u <= span / 2; u += step * (0.75 + rnd() * 0.6)) {
        let v = -other / 2;
        const major = rnd() < 0.18;
        while (v < other / 2) {
          const l = 80 + rnd() * 420, v2 = Math.min(other / 2, v + l);
          if (rnd() > gap || major) add(axis ? [P(u, v), P(u, v2)] : [P(v, u), P(v2, u)], major ? 2.2 : 1, major ? 0.55 : 0.32);
          v = v2 + (rnd() < 0.3 ? 40 + rnd() * 120 : 0);
        }
      }
    }
    // pâtés de maisons : quelques blocs pleins
    for (let i = 0; i < 70; i++) {
      const x = (rnd() - 0.5) * w * 0.9, y = (rnd() - 0.5) * h * 0.9, bw = 14 + rnd() * 34, bh = 14 + rnd() * 34;
      add([P(x, y), P(x + bw, y), P(x + bw, y + bh), P(x, y + bh), P(x, y)], 0.8, 0.12, false);
    }
  }
  district(1300, 800, 1150, 720, 0, 92, 0.22);          // centre-ville
  district(520, 480, 900, 700, -0.42, 120, 0.35);        // collines
  district(2050, 1280, 900, 640, 0.31, 110, 0.32);       // port
  district(2150, 360, 700, 520, 0.12, 130, 0.45);        // banlieue
  const curve = (a, b, c, d, n = 40) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, m = 1 - t; o.push([m * m * m * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * c[0] + t * t * t * d[0], m * m * m * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * c[1] + t * t * t * d[1]]); } return o; };
  add(curve([-50, 1400], [700, 1100], [900, 300], [2700, 200]), 3.4, 0.7);           // autoroute
  add(curve([200, -50], [900, 700], [1700, 1200], [2700, 1700]), 3.4, 0.7);          // autoroute
  const coast = curve([-50, 1080], [500, 1250], [800, 1900], [1500, 1900], 60);       // la côte
  add(coast, 1.6, 0.5, false);

  const groups = new Map();  // chemins prêts à dessiner, rangés par épaisseur et opacité
  for (const sg of segs) {
    const k = sg.w + '|' + sg.a; if (!groups.has(k)) groups.set(k, { w: sg.w, a: sg.a, p: new Path2D() });
    const p = groups.get(k).p; p.moveTo(sg.pts[0][0], sg.pts[0][1]); for (let i = 1; i < sg.pts.length; i++) p.lineTo(sg.pts[i][0], sg.pts[i][1]);
  }
  const sea = new Path2D(); sea.moveTo(coast[0][0], coast[0][1]); coast.forEach(q => sea.lineTo(q[0], q[1])); sea.lineTo(-50, 1900); sea.closePath();
  const roads = segs.filter(s => s.road && s.len > 120);

  // véhicules : un point qui roule le long d’une rue, avec une petite traînée
  const posOn = (sg, d) => {
    for (let i = 1; i < sg.pts.length; i++) {
      const a = sg.pts[i - 1], b = sg.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l];
      d -= l;
    }
    return sg.pts[sg.pts.length - 1];
  };
  const spawn = c => { c.s = roads[Math.floor(rnd() * roads.length)]; c.dir = rnd() < 0.5 ? 1 : -1; c.d = rnd() * c.s.len; c.v = 50 + rnd() * 120; c.o = rnd() < 0.16; return c; };
  const cars = Array.from({ length: 90 }, () => spawn({}));

  /* ---------- le héros ---------- */
  const cv = $('[data-city]'), cx = cv.getContext('2d');
  const mini = $('[data-mini]'), mx2 = mini.getContext('2d');
  let cw = 0, ch = 0, scale = 1;
  function size() {
    cw = cv.clientWidth; ch = cv.clientHeight;
    cv.width = cw * DPR; cv.height = ch * DPR;
    mini.width = mini.clientWidth * DPR; mini.height = mini.clientHeight * DPR;
    scale = Math.max(cw / 1500, ch / 1000) * 1.05;
  }
  size(); addEventListener('resize', size);

  let tmx = 0, tmy = 0, pmx = 0, pmy = 0;
  if (fine) addEventListener('pointermove', e => { tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5; }, { passive: true });

  const t0 = performance.now(), REVEAL = reduce ? 0 : 2600;
  // ma position sur la minimap : un tour du centre-ville
  const loop = curve([1180, 760], [1500, 600], [1600, 1000], [1180, 760], 80);
  const me = { k: 0 };
  const coords = $('[data-coords]');

  function drawCity(now, dt) {
    const el = now - t0, rev = REVEAL ? clamp(el / REVEAL, 0, 1) : 1, e = 1 - Math.pow(1 - rev, 3);
    pmx += (tmx - pmx) * 0.05; pmy += (tmy - pmy) * 0.05;
    const drift = reduce ? 0 : Math.sin(el / 9000) * 30;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.clearRect(0, 0, cw, ch);
    const sc = scale * (1.12 - e * 0.12);
    cx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (cw / 2 - (PIN[0] + drift + pmx * 60) * sc), DPR * (ch / 2 - (PIN[1] + pmy * 40) * sc));
    cx.fillStyle = 'rgba(242,241,236,.028)'; cx.fill(sea);
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (rev < 1) {
      // la carte se dessine : chaque rue apparaît depuis son début
      for (const sg of segs) {
        const delay = (Math.hypot(sg.pts[0][0] - PIN[0], sg.pts[0][1] - PIN[1]) / 1800) * 0.55, p = clamp((rev - delay) / 0.45, 0, 1);
        if (p <= 0) continue;
        cx.strokeStyle = `rgba(242,241,236,${sg.a})`; cx.lineWidth = sg.w / sc * 1.4;
        cx.setLineDash([sg.len * p, sg.len]); cx.beginPath();
        cx.moveTo(sg.pts[0][0], sg.pts[0][1]); for (let i = 1; i < sg.pts.length; i++) cx.lineTo(sg.pts[i][0], sg.pts[i][1]);
        cx.stroke();
      }
      cx.setLineDash([]);
    } else {
      for (const g of groups.values()) { cx.strokeStyle = `rgba(242,241,236,${g.a})`; cx.lineWidth = g.w / sc * 1.4; cx.stroke(g.p); }
    }
    // la circulation
    if (rev > 0.6) {
      const fade = clamp((rev - 0.6) / 0.4, 0, 1);
      for (const c of cars) {
        if (!reduce) { c.d += c.v * c.dir * dt; if (c.d < 0 || c.d > c.s.len) spawn(c); }
        const p = posOn(c.s, c.d), q = posOn(c.s, clamp(c.d - c.dir * 26, 0, c.s.len));
        cx.strokeStyle = c.o ? `rgba(255,91,20,${0.9 * fade})` : `rgba(242,241,236,${0.75 * fade})`;
        cx.lineWidth = 2.6 / sc * 1.4; cx.beginPath(); cx.moveTo(q[0], q[1]); cx.lineTo(p[0], p[1]); cx.stroke();
      }
    }
    // le point M13 RP
    if (rev > 0.3) {
      const k = (el % 2400) / 2400, f = clamp((rev - 0.3) / 0.3, 0, 1);
      cx.lineWidth = 1.6 / sc;
      for (const o of [0, 0.5]) { const kk = (k + o) % 1; cx.strokeStyle = `rgba(255,91,20,${(1 - kk) * 0.8 * f})`; cx.beginPath(); cx.arc(PIN[0], PIN[1], (8 + kk * 70) / sc * 1.3, 0, 7); cx.stroke(); }
      cx.fillStyle = `rgba(255,91,20,${f})`; cx.beginPath(); cx.arc(PIN[0], PIN[1], 6 / sc * 1.3, 0, 7); cx.fill();
    }
    // la minimap
    me.k = ((me.k + (reduce ? 0 : dt * 0.018)) % 1 + 1) % 1;
    const mp = loop[Math.floor(me.k * (loop.length - 1))], mn = loop[Math.min(loop.length - 1, Math.floor(me.k * (loop.length - 1)) + 1)];
    const head = Math.atan2(mn[1] - mp[1], mn[0] - mp[0]) + Math.PI / 2;
    const mw = mini.width, mh = mini.height, ms = mw / 420;
    mx2.setTransform(1, 0, 0, 1, 0, 0); mx2.clearRect(0, 0, mw, mh);
    mx2.setTransform(ms * Math.cos(-head), ms * Math.sin(-head), -ms * Math.sin(-head), ms * Math.cos(-head), mw / 2, mh / 2);
    mx2.translate(-mp[0], -mp[1]);
    mx2.fillStyle = 'rgba(242,241,236,.05)'; mx2.fill(sea);
    for (const g of groups.values()) { mx2.strokeStyle = `rgba(242,241,236,${Math.min(0.9, g.a + 0.2)})`; mx2.lineWidth = g.w * 1.8; mx2.stroke(g.p); }
    mx2.fillStyle = '#FF5B14'; mx2.beginPath(); mx2.arc(PIN[0], PIN[1], 14, 0, 7); mx2.fill();
    if (coords && Math.floor(el / 120) !== drawCity.last) { drawCity.last = Math.floor(el / 120); coords.textContent = `X ${String(Math.round(mp[0])).padStart(4, '0')} · Y ${String(Math.round(mp[1])).padStart(4, '0')}`; }
  }

  /* ---------- l’heure de Paris, comme un HUD ---------- */
  const clock = $('[data-clock]'), date = $('[data-date]');
  const tick = () => {
    const d = new Date();
    clock.textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    date.textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
  };
  tick(); setInterval(tick, 10000);

  /* ---------- connexion pilotée par le scroll ---------- */
  const load = $('[data-load]'), pct = $('[data-pct]'), steps = $$('[data-steps] li');
  function drawLoad() {
    let p = 1;
    if (!reduce) { const r = load.getBoundingClientRect(); p = clamp(-r.top / (r.height - innerHeight), 0, 1); }
    load.style.setProperty('--p', p.toFixed(4));
    pct.textContent = Math.round(p * 100);
    let cur = false;
    steps.forEach((li, i) => {
      const on = p >= (i + 1) / (steps.length + 0.4);
      li.classList.toggle('on', on);
      li.classList.toggle('cur', !on && !cur && p > 0.01 && (cur = true));
    });
    load.classList.toggle('done', p > 0.97);
  }

  /* ---------- les quartiers : défilement horizontal ---------- */
  const qs = $('[data-qs]'), track = $('[data-track]'), quarters = $$('.q', track);
  let hz = false;
  function layoutQs() {
    hz = !reduce && innerWidth >= 900;
    qs.classList.toggle('h', hz);
    if (hz) { track.style.transform = ''; qs.style.height = (innerHeight + track.scrollWidth - innerWidth) + 'px'; }
    else { qs.style.height = ''; track.style.transform = ''; }
  }
  addEventListener('resize', layoutQs); addEventListener('load', layoutQs); layoutQs();
  function drawQs() {
    if (hz) {
      const r = qs.getBoundingClientRect(), max = qs.offsetHeight - innerHeight, p = clamp(-r.top / (max || 1), 0, 1);
      track.style.transform = `translate3d(${(-p * (track.scrollWidth - innerWidth)).toFixed(1)}px,0,0)`;
    }
    for (const q of quarters) {
      const r = q.getBoundingClientRect();
      const d = reduce ? 1 : hz ? clamp((innerWidth - r.left) / (innerWidth * 0.55), 0, 1) : clamp((innerHeight - r.top) / (innerHeight * 0.6), 0, 1);
      q.style.setProperty('--d', d.toFixed(3));
    }
  }

  /* ---------- la carte d’identité qui pivote ---------- */
  const tilt = $('[data-tilt]'), card = $('[data-card]');
  let hover = false;
  if (fine) {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      hover = true; card.classList.add('live');
      card.style.setProperty('--rx', ((0.5 - y) * 16).toFixed(2) + 'deg'); card.style.setProperty('--ry', ((x - 0.5) * 22).toFixed(2) + 'deg');
      card.style.setProperty('--sx', (x * 100).toFixed(1) + '%'); card.style.setProperty('--sy', (y * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', () => { hover = false; card.classList.remove('live'); });
  }
  function idleCard(now) {
    if (hover || reduce) return;
    const r = tilt.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const t = now / 1000;
    card.style.setProperty('--rx', (Math.sin(t * 0.8) * 5).toFixed(2) + 'deg'); card.style.setProperty('--ry', (Math.cos(t * 0.6) * 8).toFixed(2) + 'deg');
    card.style.setProperty('--sx', (50 + Math.cos(t * 0.6) * 40).toFixed(1) + '%'); card.style.setProperty('--sy', (40 + Math.sin(t * 0.8) * 30).toFixed(1) + '%');
  }
  const status = $('[data-status]');
  $$('[data-go]').forEach(a => a.addEventListener('click', () => { status.textContent = 'En route vers la ville'; status.classList.add('arrived'); }));
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.copy, txt = b.textContent, ok = () => { b.textContent = 'Copié ✓'; setTimeout(() => { b.textContent = txt; }, 1800); };
    if (navigator.clipboard) navigator.clipboard.writeText(v).then(ok, () => prompt('Copie l’adresse :', v)); else prompt('Copie l’adresse :', v);
  }));

  /* ---------- boutons aimantés ---------- */
  if (fine && !reduce) $$('[data-magnet]').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1),background .3s'; b.style.transform = ''; setTimeout(() => { b.style.transition = ''; }, 600); });
  });

  /* ---------- apparitions ---------- */
  const io = new IntersectionObserver(en => en.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  $$('.rv').forEach(el => io.observe(el));

  /* ---------- barre du haut ---------- */
  const bar = $('.bar'); let lastY = scrollY;
  const mq = $('[data-mq]'); let mqX = 0;

  /* ---------- une seule boucle ---------- */
  let prev = performance.now(), heroOn = true;
  new IntersectionObserver(([x]) => { heroOn = x.isIntersecting; }).observe($('.hero'));
  function frame(now) {
    const dt = clamp((now - prev) / 1000, 0, 0.05); prev = now;
    if (heroOn) drawCity(now, dt);
    drawLoad(); drawQs(); idleCard(now);
    const y = scrollY;
    bar.classList.toggle('solid', y > 40);
    if (y - lastY > 6 && y > 400) bar.classList.add('hide'); else if (lastY - y > 6) bar.classList.remove('hide');
    lastY = y;
    if (mq && !reduce) { mqX -= 0.7; const w = mq.scrollWidth / 2; if (-mqX > w) mqX += w; mq.style.transform = `translate3d(${mqX.toFixed(1)}px,0,0)`; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- départ ---------- */
  const go = () => requestAnimationFrame(() => document.documentElement.classList.add('ready'));
  if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]).then(go); else go();
})();
