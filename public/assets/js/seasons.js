/* Siroxtag — saisons et fêtes
   Décors 100 % SVG, aucune ressource externe, aucun traceur.
   Noël, Nouvel An, Saint-Valentin, Pâques, fête de la musique, été, rentrée, Halloween, Black Friday : accessoire sur le logo, décors posés sur les
   conteneurs (sapins, bonhommes de neige, citrouilles…), particules qui tombent et décompte en bas de l’écran.
   Aperçu : ?season=noel | nouvelan | valentin | paques | musique | ete | rentree | halloween | blackfriday   ·   ?season=off pour couper.
   Noël : neige, bonnet, compte à rebours et calendrier restent dans noel.js. Choix « Couper les décors » retenu dans ce navigateur (clé sx-season-off). */
(() => {
  'use strict';
  if (window.__sxSeasons) return; window.__sxSeasons = true;
  const D = document, root = D.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = D) => Array.from(r.querySelectorAll(s));
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------- 1. quelle saison ? ---------- */
  const easter = y => { // algorithme de Meeus
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  };
  const DAY = 864e5;
  function pick(now) {
    const y = now.getFullYear(), t = +now, at = (m, d, h = 0) => +new Date(y, m - 1, d, h);
    if (t >= at(12, 1) && t < at(12, 27)) return { id: 'noel', target: at(12, 25), label: 'Noël', link: '/avent/' };
    if (t >= at(12, 27) || t < at(1, 6)) { const ny = t >= at(12, 27) ? y + 1 : y; return { id: 'nouvelan', target: +new Date(ny, 0, 1), label: 'Nouvel An', year: ny }; }
    if (t >= at(2, 6) && t < at(2, 15)) return { id: 'valentin', target: at(2, 14), label: 'Saint-Valentin' };
    const e = +easter(y); if (t >= e - 12 * DAY && t < e + 2 * DAY) return { id: 'paques', target: e, label: 'Pâques' };
    if (t >= at(6, 14) && t < at(6, 23)) return { id: 'musique', target: at(6, 21), label: 'Fête de la musique' };
    if (t >= at(6, 23) && t < at(8, 25)) return { id: 'ete', target: null, label: 'L’été' };
    if (t >= at(8, 25) && t < at(9, 11)) return { id: 'rentree', target: at(9, 1), label: 'La rentrée' };
    const th = (() => { const d = new Date(y, 10, 1); d.setDate(1 + ((4 - d.getDay() + 7) % 7) + 21); return d; })(), bf = +new Date(y, 10, th.getDate() + 1);   // Thanksgiving = 4e jeudi de novembre
    if (t >= bf - 5 * DAY && t < Math.min(bf + 4 * DAY, at(12, 1))) return { id: 'blackfriday', target: bf, label: 'Black Friday' };
    if (t >= at(10, 15) && t < at(11, 2)) return { id: 'halloween', target: at(10, 31), label: 'Halloween' };
    return null;
  }
  const noelPrev = (() => { try { return sessionStorage.getItem('sx-noel-preview') === '1'; } catch (e) { return false; } })();
  const noelOff = store.get('sx-noel-off') === 'true';
  const qs = new URLSearchParams(location.search).get('season') || (noelPrev ? 'noel' : null);
  let S;
  if (qs === 'off' || (!qs && store.get('sx-season-off') === '1')) return;
  const NOW = new Date();
  if (qs) {
    const m = { noel: 'noel', nouvelan: 'nouvelan', valentin: 'valentin', paques: 'paques', ete: 'ete', halloween: 'halloween', musique: 'musique', rentree: 'rentree', blackfriday: 'blackfriday' }[qs];
    const base = pick(NOW) || {};
    S = m ? { id: m, label: { noel: 'Noël', nouvelan: 'Nouvel An', valentin: 'Saint-Valentin', paques: 'Pâques', ete: 'L’été', halloween: 'Halloween', musique: 'Fête de la musique', rentree: 'La rentrée', blackfriday: 'Black Friday' }[m], target: +NOW + 6.6 * DAY, year: NOW.getFullYear() + 1, link: m === 'noel' ? '/avent/' : null } : null;
    if (!S) S = base.id ? base : null;
  } else S = pick(NOW);
  if (!S) return;
  // Noël : la neige, le bonnet, la pilule et le calendrier viennent de noel.js ; ici, seulement les décors posés sur les conteneurs
  const NOEL_JS = S.id === 'noel';
  if (NOEL_JS && noelOff) return;

  /* ---------- 2. outils ---------- */
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pickOf = a => a[Math.floor(rnd() * a.length)];
  const svg = (vb, body, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

  /* ---------- 3. dessins ---------- */
  const TALL = {
    noel: [
      svg('0 0 80 100', `<polygon points="40,3 43.5,12 53,12 45.5,17.5 48.5,27 40,21.5 31.5,27 34.5,17.5 27,12 36.5,12" fill="#FFD84D"/><polygon points="40,16 62,46 18,46" fill="#1F8A4C"/><polygon points="40,32 68,68 12,68" fill="#17773F"/><polygon points="40,50 74,88 6,88" fill="#0F6633"/><rect x="35" y="88" width="10" height="11" rx="1" fill="#6B3E1F"/><path d="M19 46q6-5 11-2 5-5 10-1 6-4 11 1 5-3 10 2z" fill="#fff"/><path d="M14 68q7-6 13-2 6-5 13-1 7-5 13 0 6-3 12 3z" fill="#fff"/><path d="M8 88q8-6 15-2 7-6 15-1 8-5 15 0 7-3 14 3z" fill="#fff"/><circle cx="33" cy="58" r="3" fill="#EF4444"/><circle cx="50" cy="55" r="3" fill="#60A5FA"/><circle cx="44" cy="78" r="3.2" fill="#FACC15"/><circle cx="26" cy="79" r="3" fill="#EF4444"/><circle cx="58" cy="80" r="3" fill="#60A5FA"/>`, 'sx-twinkle'),
      svg('0 0 80 100', `<circle cx="40" cy="79" r="20" fill="#fff" stroke="#BFD7F2" stroke-width="2"/><circle cx="40" cy="49" r="14.5" fill="#fff" stroke="#BFD7F2" stroke-width="2"/><circle cx="40" cy="27" r="11" fill="#fff" stroke="#BFD7F2" stroke-width="2"/><path d="M22 50 8 40M58 50 72 41" stroke="#6B3E1F" stroke-width="3" stroke-linecap="round"/><rect x="31" y="6" width="18" height="11" fill="#171717"/><rect x="26" y="16" width="28" height="4" rx="1.5" fill="#171717"/><rect x="31" y="13" width="18" height="3" fill="#EF4444"/><circle cx="36" cy="25" r="1.7" fill="#171717"/><circle cx="44" cy="25" r="1.7" fill="#171717"/><polygon points="40,28 53,31 40,33" fill="#F97316"/><rect x="28" y="35" width="24" height="6" rx="3" fill="#EF4444"/><rect x="45" y="38" width="6" height="14" rx="2" fill="#DC2626"/><circle cx="40" cy="52" r="1.8" fill="#171717"/><circle cx="40" cy="62" r="1.8" fill="#171717"/><circle cx="40" cy="72" r="1.8" fill="#171717"/>`)
    ],
    halloween: [
      svg('0 0 80 100', `<rect x="37" y="22" width="7" height="14" rx="2" fill="#4D7C0F" transform="rotate(8 40 30)"/><ellipse cx="40" cy="66" rx="34" ry="29" fill="#F97316"/><path d="M40 38c-10 5-14 18-14 28s4 21 14 27M40 38c10 5 14 18 14 28s-4 21-14 27" fill="none" stroke="#C2410C" stroke-width="2.5"/><polygon points="22,56 33,56 27,46" fill="#1C1917"/><polygon points="47,56 58,56 52,46" fill="#1C1917"/><path d="M24 72l6 7 5-6 5 7 5-7 6 6 6-7-3 14h-36z" fill="#1C1917"/><ellipse cx="40" cy="66" rx="34" ry="29" fill="#FACC15" opacity=".12" class="sx-glow"/>`),
      svg('0 0 80 100', `<path d="M12 92V44a28 28 0 0 1 56 0v48l-9-8-9 8-10-8-10 8-9-8z" fill="#F4F4FF" stroke="#C9C9EE" stroke-width="2"/><ellipse cx="30" cy="44" rx="4.5" ry="6.5" fill="#1F1B2E"/><ellipse cx="50" cy="44" rx="4.5" ry="6.5" fill="#1F1B2E"/><ellipse cx="40" cy="60" rx="5" ry="7" fill="#1F1B2E"/>`, 'sx-float')
    ],
    nouvelan: [
      svg('0 0 80 100', `<rect x="12" y="46" width="56" height="48" rx="3" fill="#7C3AED"/><rect x="8" y="34" width="64" height="16" rx="3" fill="#8B5CF6"/><rect x="35" y="34" width="10" height="60" fill="#FACC15"/><path d="M40 34c-8-16-26-12-20-3 4 6 14 4 20 3zM40 34c8-16 26-12 20-3-4 6-14 4-20 3z" fill="#FACC15"/><circle cx="40" cy="33" r="4.5" fill="#EAB308"/>`),
      svg('0 0 80 100', `<path d="M40 3c-14 0-19 13-19 26 0 16 12 25 19 25s19-9 19-25C59 16 54 3 40 3z" fill="#2563EB"/><path d="M40 54l-4 9h8z" fill="#2563EB"/><path d="M40 63c-3 12 4 18 0 36" fill="none" stroke="#9CA3AF" stroke-width="1.6"/><text x="40" y="35" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="15" fill="#FACC15" class="sx-yr">2027</text>`, 'sx-float')
    ],
    valentin: [
      svg('0 0 80 100', `<path d="M40 52C20 38 14 22 24 12c8-8 16-2 16 6 0-8 8-14 16-6 10 10 4 26-16 40z" fill="#F43F5E"/><path d="M40 52c-2 14 4 24 0 47" fill="none" stroke="#9CA3AF" stroke-width="1.6"/><path d="M28 18c2-4 6-5 9-3" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none" opacity=".7"/>`, 'sx-float'),
      svg('0 0 80 100', `<path d="M40 98V58" stroke="#15803D" stroke-width="4" stroke-linecap="round"/><path d="M40 82c-14-2-20-10-20-16 12 0 20 6 20 16zM40 76c12-2 18-9 18-15-11 0-18 5-18 15z" fill="#16A34A"/><path d="M40 20c-12 0-20 8-18 20 2 11 10 18 18 18s16-7 18-18c2-12-6-20-18-20z" fill="#E11D48"/><path d="M40 28c-6 0-11 4-11 10 0 5 5 9 11 9s11-4 11-9c0-6-5-10-11-10z" fill="#BE123C"/><path d="M40 33c-3 0-5 2-5 5s2 4 5 4 5-1 5-4-2-5-5-5z" fill="#F43F5E"/>`)
    ],
    paques: [
      svg('0 0 80 100', `<ellipse cx="40" cy="60" rx="29" ry="37" fill="#C4B5FD"/><path d="M11 52q7-8 14 0t14 0 14 0 14 0v12q-7 8-14 0t-14 0-14 0-14 0z" fill="#FDE68A"/><circle cx="26" cy="34" r="4" fill="#F9A8D4"/><circle cx="52" cy="30" r="4" fill="#86EFAC"/><circle cx="40" cy="80" r="4" fill="#F9A8D4"/><circle cx="22" cy="80" r="3" fill="#86EFAC"/><circle cx="58" cy="78" r="3" fill="#86EFAC"/>`, 'sx-float'),
      svg('0 0 80 100', `<path d="M40 98V56" stroke="#15803D" stroke-width="4" stroke-linecap="round"/><path d="M40 92c-12-3-17-12-17-22 11 2 17 10 17 22zM40 88c10-3 15-11 15-20-10 2-15 9-15 20z" fill="#22C55E"/><path d="M22 24c0 18 8 34 18 34s18-16 18-34c-6 4-12 0-18-8-6 8-12 12-18 8z" fill="#FB7185"/><path d="M40 16c-4 10-4 26 0 42 4-16 4-32 0-42z" fill="#F43F5E"/>`)
    ],
    musique: [
      svg('0 0 80 100', `<ellipse cx="26" cy="82" rx="15" ry="11" fill="#8B5CF6" transform="rotate(-18 26 82)"/><path d="M38 78V14l34 10v14L47 30v52" fill="none" stroke="#6D28D9" stroke-width="5" stroke-linejoin="round"/><path d="M38 14l34 10v14L38 28z" fill="#3B82F6"/>`, 'sx-float'),
      svg('0 0 80 100', `<circle cx="40" cy="58" r="36" fill="#111827"/><circle cx="40" cy="58" r="30" fill="none" stroke="#374151" stroke-width="1.5"/><circle cx="40" cy="58" r="23" fill="none" stroke="#374151" stroke-width="1.5"/><circle cx="40" cy="58" r="12" fill="#EC4899"/><circle cx="40" cy="58" r="3" fill="#111827"/><path d="M18 36a30 30 0 0 1 20-10" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none" opacity=".35"/>`, 'sx-spin')
    ],
    rentree: [
      svg('0 0 80 100', `<polygon points="28,6 52,6 52,70 40,88 28,70" fill="#FACC15"/><polygon points="28,70 52,70 40,88" fill="#FCD9B6"/><polygon points="36,80 44,80 40,88" fill="#374151"/><rect x="28" y="6" width="24" height="9" fill="#EC4899"/><rect x="28" y="15" width="24" height="5" fill="#9CA3AF"/><path d="M34 20v50M40 20v66M46 20v50" stroke="#EAB308" stroke-width="1.2"/>`),
      svg('0 0 80 100', `<rect x="10" y="46" width="60" height="46" rx="6" fill="#2563EB"/><path d="M10 52c0-14 12-24 30-24s30 10 30 24z" fill="#1D4ED8"/><rect x="26" y="64" width="28" height="22" rx="4" fill="#3B82F6"/><path d="M28 64v-6a12 12 0 0 1 24 0v6" fill="none" stroke="#1E3A8A" stroke-width="3"/><rect x="34" y="72" width="12" height="4" rx="2" fill="#FACC15"/><path d="M30 28c0-8 4-14 10-14s10 6 10 14" fill="none" stroke="#1E3A8A" stroke-width="4" stroke-linecap="round"/>`)
    ],
    blackfriday: [
      svg('0 0 80 100', `<path d="M14 30 40 6l26 24v62H14z" fill="#FACC15"/><circle cx="40" cy="22" r="5" fill="#111827"/><path d="M40 18c-12-8-20-2-18 6" fill="none" stroke="#111827" stroke-width="2"/><text x="40" y="62" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="22" fill="#111827">-50</text><text x="40" y="82" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="16" fill="#111827">%</text>`, 'sx-float'),
      svg('0 0 80 100', `<path d="M12 36h56l-5 58H17z" fill="#111827" stroke="#FACC15" stroke-width="2"/><path d="M28 40V28a12 12 0 0 1 24 0v12" fill="none" stroke="#FACC15" stroke-width="3.5" stroke-linecap="round"/><text x="40" y="76" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="18" fill="#FACC15">BLACK</text>`)
    ],
    ete: [
      svg('0 0 80 100', `<path d="M40 98C38 78 40 56 46 34" fill="none" stroke="#92400E" stroke-width="6" stroke-linecap="round"/><path d="M46 34C34 22 18 24 8 36c14-6 26-4 38-2zM46 34C38 18 26 10 12 12c14 4 24 12 34 22zM46 34c4-16 16-24 30-24-12 6-22 14-30 24zM46 34c14-10 26-8 32 4-10-6-20-6-32-4zM46 34c8 8 14 18 14 30-6-12-10-20-14-30z" fill="#16A34A"/><circle cx="46" cy="36" r="3" fill="#78350F"/>`),
      svg('0 0 80 100', `<path d="M40 98V32" stroke="#78350F" stroke-width="3" stroke-linecap="round"/><path d="M6 36C10 16 26 6 40 6s30 10 34 30z" fill="#EF4444"/><path d="M40 6c-6 8-8 20-8 30h8zM40 6c6 8 8 20 8 30h-8zM6 36c8-6 16-6 26 0 8-6 18-6 26 0 6-3 10-3 16 0" fill="#fff"/><path d="M40 6c-6 8-8 20-8 30M40 6c6 8 8 20 8 30" fill="none" stroke="#EF4444" stroke-width="1"/>`)
    ]
  };

  const HAT = {
    noel: svg('0 0 60 50', `<path d="M6 40C8 18 24 6 40 8c-6 6-4 14-2 22z" fill="#DC2626"/><path d="M40 8c8 2 14 8 12 18" fill="none" stroke="#B91C1C" stroke-width="5" stroke-linecap="round"/><rect x="2" y="34" width="48" height="12" rx="6" fill="#fff"/><circle cx="52" cy="28" r="6" fill="#fff"/>`, 'sx-hat'),
    halloween: svg('0 0 60 56', `<path d="M30 3c-2 14-6 22-12 30h24c-3-6-8-14-12-30z" fill="#4C1D95"/><path d="M30 3c4 2 8 6 9 11" fill="none" stroke="#4C1D95" stroke-width="4" stroke-linecap="round"/><ellipse cx="30" cy="38" rx="26" ry="7" fill="#2E1065"/><rect x="19" y="26" width="22" height="5" fill="#F97316"/>`, 'sx-hat'),
    nouvelan: svg('0 0 60 56', `<polygon points="30,6 46,46 14,46" fill="#8B5CF6"/><path d="M22 34l8-8 12 12M18 44l16-18" stroke="#FACC15" stroke-width="3" fill="none"/><circle cx="30" cy="6" r="5.5" fill="#FACC15"/><rect x="12" y="44" width="36" height="5" rx="2.5" fill="#3B82F6"/>`, 'sx-hat'),
    valentin: svg('0 0 60 50', `<path d="M30 44C10 32 6 18 14 10c7-6 14-1 16 6 2-7 9-12 16-6 8 8 4 22-16 34z" fill="#F43F5E"/><path d="M6 40 54 14" stroke="#7C2D12" stroke-width="2.5"/><polygon points="54,14 46,13 50,20" fill="#7C2D12"/>`, 'sx-hat'),
    paques: svg('0 0 60 56', `<path d="M18 46C8 30 10 8 20 6c8-1 8 22 6 40zM42 46c10-16 8-38-2-40-8-1-8 22-6 40z" fill="#fff" stroke="#E5E7EB" stroke-width="1.5"/><path d="M20 38c-3-12-2-24 1-28M40 38c3-12 2-24-1-28" fill="none" stroke="#F9A8D4" stroke-width="4" stroke-linecap="round"/>`, 'sx-hat'),
    musique: svg('0 0 60 50', `<path d="M8 34V26a22 22 0 0 1 44 0v8" fill="none" stroke="#1F2937" stroke-width="5" stroke-linecap="round"/><rect x="2" y="28" width="12" height="18" rx="5" fill="#8B5CF6"/><rect x="46" y="28" width="12" height="18" rx="5" fill="#3B82F6"/>`, 'sx-hat'),
    rentree: svg('0 0 60 50', `<polygon points="30,6 58,20 30,34 2,20" fill="#1F2937"/><path d="M14 27v10c0 5 7 9 16 9s16-4 16-9V27l-16 8z" fill="#374151"/><path d="M54 22v14" stroke="#FACC15" stroke-width="2"/><circle cx="54" cy="38" r="3.2" fill="#FACC15"/>`, 'sx-hat'),
    blackfriday: svg('0 0 60 50', `<path d="M6 14 20 2h32v40H20z" fill="#FACC15"/><circle cx="16" cy="12" r="3" fill="#111827"/><text x="36" y="26" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="14" fill="#111827">-50</text><text x="36" y="39" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="10" fill="#111827">%</text>`, 'sx-hat'),
    ete: svg('0 0 60 30', `<path d="M4 6h52v6c0 8-6 12-14 12s-10-6-12-6-4 6-12 6S4 20 4 12z" fill="#111827"/><path d="M4 8 0 4M56 8l4-4" stroke="#111827" stroke-width="3" stroke-linecap="round"/><path d="M10 9l10 8M36 9l10 8" stroke="#fff" stroke-width="1.5" opacity=".5"/>`, 'sx-hat sx-glasses')
  };

  /* ---------- 4. bandeaux posés sur le bord haut des conteneurs ---------- */
  function cap(id, w) {
    const n = Math.max(4, Math.round(w / 46)), step = w / n;
    if (id === 'noel') { let d = `M0 16V9`; for (let i = 0; i < n; i++) { const x = i * step, h = 4 + rnd() * 6; d += `q${step / 4} ${-h} ${step / 2} 0t${step / 2} 0`; } d += `V16z`; return svg(`0 0 ${w} 16`, `<path d="${d}" fill="#fff" opacity=".96"/><path d="${d}" fill="none" stroke="#BFD7F2" stroke-width="1"/>`, 'sx-cap'); }
    if (id === 'nouvelan') { let b = '', y0 = 4; const cols = ['#F43F5E', '#FACC15', '#3B82F6', '#22C55E', '#A855F7']; for (let i = 0; i < n; i++) { const x = (i + .5) * step; b += `<circle cx="${x}" cy="${y0 + 8}" r="3.4" fill="${cols[i % 5]}" class="sx-bulb" style="animation-delay:${(i % 5) * 0.35}s"/>`; } return svg(`0 0 ${w} 18`, `<path d="M0 3Q${w / 4} 12 ${w / 2} 3T${w} 3" fill="none" stroke="#374151" stroke-width="1.5"/>${b}`, 'sx-cap sx-garland'); }
    if (id === 'valentin') { let b = ''; for (let i = 0; i < n; i++) { const x = (i + .5) * step; b += `<path d="M${x} 20c-7-4-9-9-6-12 3-2 5 0 6 2 1-2 3-4 6-2 3 3 1 8-6 12z" fill="${i % 2 ? '#F43F5E' : '#FB7185'}"/>`; } return svg(`0 0 ${w} 22`, `<path d="M0 2Q${w / 4} 9 ${w / 2} 2T${w} 2" fill="none" stroke="#9CA3AF" stroke-width="1.2"/>${b}`, 'sx-cap'); }
    if (id === 'musique') { let b = ''; const m = Math.round(w / 9); for (let i = 0; i < m; i++) b += `<rect x="${i * (w / m) + 1}" y="0" width="${Math.max(3, w / m - 3)}" height="16" rx="1.5" fill="${i % 2 ? '#8B5CF6' : '#3B82F6'}" class="sx-eq" style="animation-delay:${(i * 0.13 % 1.2).toFixed(2)}s"/>`; return svg(`0 0 ${w} 16`, b, 'sx-cap sx-eqs'); }
    if (id === 'rentree') { let t = ''; for (let x = 0; x <= w; x += 12) t += `<path d="M${x} 16v${x % 60 === 0 ? 11 : 6}" stroke="#1F2937" stroke-width="1.2"/>`; return svg(`0 0 ${w} 28`, `<rect x="0" y="12" width="${w}" height="5" rx="1" fill="#FACC15" stroke="#CA8A04" stroke-width=".8"/>${t.replace(/M(\d+) 16/g, 'M$1 17')}`, 'sx-cap'); }
    if (id === 'blackfriday') { let t = ''; for (let x = -16; x < w + 16; x += 24) t += `<polygon points="${x},0 ${x + 12},0 ${x + 4},12 ${x - 8},12" fill="#111827"/>`; return svg(`0 0 ${w} 12`, `<rect width="${w}" height="12" fill="#FACC15"/>${t}`, 'sx-cap'); }
    if (id === 'paques' || id === 'ete') { const c = id === 'paques' ? ['#22C55E', '#16A34A'] : ['#FCD34D', '#F59E0B']; let a = '', bb = ''; for (let i = 0; i < n * 2; i++) { const x = (i + .5) * (w / (n * 2)), h = 6 + rnd() * 8; a += id === 'paques' ? `<path d="M${x - 5} 16Q${x} ${14 - h * 1.5} ${x + 5} 16z" fill="${c[i % 2]}"/>` : `<path d="M${x - step / 2} 16q${step / 2} ${-h} ${step} 0z" fill="${c[i % 2]}"/>`; } return svg(`0 0 ${w} 16`, a, 'sx-cap'); }
    return '';
  }

  /* ---------- 5. mise en place ---------- */
  const css = `
.sx-on .brand{position:relative;display:inline-block;overflow:visible}
.sx-hat{position:absolute;left:-10px;top:-17px;width:30px;height:auto;transform:rotate(-17deg);transform-origin:20% 90%;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35));animation:sxwob 5s ease-in-out infinite}
.sx-hat.sx-glasses{left:3px;top:2px;width:42px;transform:none;animation:none;opacity:.95}
@keyframes sxwob{50%{transform:rotate(-12deg) translateY(-1px)}}
.sx-deco{position:absolute;left:0;right:0;top:0;height:0;z-index:4;pointer-events:none}
.sx-deco .sx-t{position:absolute;bottom:0;width:var(--w,60px);height:auto;transform-origin:50% 100%;transform:translateY(2px) rotate(var(--r,0deg));animation:sxpop .9s cubic-bezier(.16,1,.3,1) both;animation-delay:var(--dl,0s)}
.sx-deco .sx-cap{position:absolute;left:0;top:-8px;width:100%;height:auto;display:block;overflow:visible}
@keyframes sxpop{from{transform:translateY(40px) scale(.6) rotate(var(--r,0deg));opacity:0}to{opacity:1}}
.sx-twinkle circle{animation:sxtw 2.4s ease-in-out infinite}.sx-twinkle circle:nth-of-type(2n){animation-delay:.8s}.sx-twinkle circle:nth-of-type(3n){animation-delay:1.5s}
@keyframes sxtw{50%{opacity:.35}}
.sx-eq{transform-box:fill-box;transform-origin:50% 100%;animation:sxeq 1.1s ease-in-out infinite}@keyframes sxeq{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}
.sx-spin svg,svg.sx-spin{animation:sxspin 6s linear infinite}@keyframes sxspin{to{transform:rotate(360deg)}}
.sx-bulb{animation:sxbulb 1.6s ease-in-out infinite}@keyframes sxbulb{50%{opacity:.3}}
.sx-float{animation:sxfl 4.5s ease-in-out infinite}@keyframes sxfl{50%{transform:translateY(-4px) rotate(2deg)}}
.sx-glow{animation:sxgl 2.2s ease-in-out infinite}@keyframes sxgl{50%{opacity:.5}}
.sx-fall{position:fixed;inset:0;z-index:58;pointer-events:none;overflow:hidden}
.sx-p{position:absolute;top:-24px;left:var(--x);width:var(--s);height:var(--s);opacity:var(--o,.9);animation:sxfall var(--d) linear var(--dl) infinite;will-change:transform}
.sx-p svg{width:100%;height:100%;display:block;animation:sxsway var(--sw) ease-in-out infinite alternate}
@keyframes sxfall{to{transform:translate3d(var(--dx,0),calc(100vh + 40px),0)}}
@keyframes sxsway{from{transform:translateX(-14px) rotate(-20deg)}to{transform:translateX(14px) rotate(20deg)}}
.sx-fall.up .sx-p{top:auto;bottom:-24px;animation-name:sxrise}
@keyframes sxrise{to{transform:translate3d(var(--dx,0),calc(-100vh - 40px),0)}}
.sx-bat{position:absolute;top:var(--y);left:-60px;width:34px;animation:sxbat var(--d) linear var(--dl) infinite}
@keyframes sxbat{to{transform:translate3d(calc(100vw + 120px),var(--dy,30px),0)}}
.sx-bat svg{width:100%;animation:sxflap .35s ease-in-out infinite alternate;transform-origin:50% 50%}
@keyframes sxflap{to{transform:scaleY(.55)}}
.sx-pill{position:fixed;left:50%;bottom:18px;z-index:70;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:10px 12px 10px 14px;border-radius:999px;background:rgba(20,20,24,.86);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.16);color:#fff;font:600 14px/1 'Archivo',system-ui,sans-serif;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.28);animation:sxup .9s cubic-bezier(.16,1,.3,1) 1.2s both}
.sx-pill a{color:inherit;text-decoration:none;display:flex;align-items:center;gap:10px}
.sx-pill svg.sx-ic{width:18px;height:18px}
.sx-pill b{font-variant-numeric:tabular-nums}
.sx-pill button{all:unset;cursor:pointer;width:22px;height:22px;display:grid;place-items:center;border-radius:50%;opacity:.55;font-size:15px;line-height:1}
.sx-pill button:hover,.sx-pill button:focus-visible{opacity:1;background:rgba(255,255,255,.14)}
@keyframes sxup{from{transform:translate(-50%,30px);opacity:0}}
@media (max-width:640px){.sx-pill{bottom:14px;font-size:13px;left:42%}}
@media print{.sx-deco,.sx-fall,.sx-pill,.sx-hat{display:none}}
@media (prefers-reduced-motion:reduce){.sx-hat,.sx-twinkle circle,.sx-bulb,.sx-float,.sx-glow,.sx-deco .sx-t{animation:none!important}}
`;
  const st = D.createElement('style'); st.textContent = css; D.head.appendChild(st);
  root.classList.add('sx-on', 'sx-' + S.id);

  // accessoire sur le logo
  if (!NOEL_JS) $$('.brand').forEach(b => { if (!b.querySelector('.sx-hat')) b.insertAdjacentHTML('afterbegin', HAT[S.id]); });

  // décors sur les conteneurs
  const tall = TALL[S.id] || [];
  const TARGETS = '.sec, .vcard, .vl-card, .foot, .faq-sec, .hero + .marquee';
  const seen = new Set();
  function decorate() {
    $$('.sx-deco').forEach(n => n.remove());
    seed = 7; let k = 0;
    $$(TARGETS).forEach(el => {
      if (seen.has(el) && false) return;
      if (el.closest('.pj-track, .pj-pin, .cc, .drawer')) return;
      const w = el.clientWidth; if (w < 160) return;
      const cs = getComputedStyle(el); if (cs.position === 'static') el.style.position = 'relative';
      const big = w > 700, deco = D.createElement('div'); deco.className = 'sx-deco'; deco.setAttribute('aria-hidden', 'true');
      let html = cap(S.id, w);
      const n = big ? Math.min(3, Math.round(w / 520)) : (w > 330 ? 1 : 0);
      const slots = big ? [.06, .5, .86] : [.8];
      for (let i = 0; i < n && tall.length; i++) {
        const size = big ? 54 + rnd() * 22 : 40 + rnd() * 10, left = Math.max(8, Math.min(w - size - 8, (slots[(i + k) % slots.length] + (rnd() - .5) * .05) * w));
        html += `<span class="sx-t" style="left:${left}px;--w:${size}px;--r:${(rnd() * 10 - 5).toFixed(1)}deg;--dl:${(0.15 * i + 0.1 * (k % 5)).toFixed(2)}s">${tall[(i + k) % tall.length]}</span>`;
      }
      k++;
      deco.innerHTML = html; el.prepend(deco);
    });
  }
  if (S.id === 'nouvelan') { const yr = String(S.year || NOW.getFullYear() + 1); TALL.nouvelan[1] = TALL.nouvelan[1].replace('2027', yr); }
  const onReady = fn => D.readyState === 'loading' ? D.addEventListener('DOMContentLoaded', fn) : fn();
  onReady(() => {
    decorate();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(decorate, 250); });
    addEventListener('load', () => setTimeout(decorate, 300));

    // particules
    if (!reduce && !NOEL_JS) {
      const wrap = D.createElement('div'); wrap.className = 'sx-fall' + (S.id === 'valentin' ? ' up' : ''); wrap.setAttribute('aria-hidden', 'true');
      const small = innerWidth < 700, N = { noel: small ? 22 : 38, nouvelan: small ? 24 : 42, valentin: small ? 10 : 16, halloween: small ? 4 : 7, paques: small ? 6 : 10, musique: small ? 10 : 18, rentree: small ? 10 : 18, blackfriday: small ? 10 : 16, ete: 0 }[S.id] || 0;
      const flake = svg('0 0 10 10', `<g stroke="#A9CDF5" stroke-width="1.4" stroke-linecap="round"><path d="M5 0v10M0 5h10M1.6 1.6l6.8 6.8M8.4 1.6 1.6 8.4"/></g>`);
      const heart = c => svg('0 0 10 10', `<path d="M5 9C1 6 0 3.5 1.6 2c1.4-1.2 2.6-.4 3.4 1 .8-1.4 2-2.2 3.4-1C10 3.5 9 6 5 9z" fill="${c}"/>`);
      const bat = svg('0 0 34 16', `<path d="M17 4c2 0 3 2 3 4l4-5c4 1 8 4 10 8-3-1-5-1-7 1-2-2-4-2-5 0-1 2-3 3-5 3s-4-1-5-3c-1-2-3-2-5 0-2-2-4-2-7-1 2-4 6-7 10-8l4 5c0-2 1-4 3-4z" fill="#8B7BB5" stroke="#1F1B2E" stroke-width="1"/>`);
      const conf = c => svg('0 0 10 10', `<rect x="1" y="2" width="8" height="5" fill="${c}"/>`);
      const egg = c => svg('0 0 10 12', `<ellipse cx="5" cy="6.5" rx="4" ry="5" fill="${c}"/><path d="M1.2 6q1.9-1.6 3.8 0t3.8 0" stroke="#fff" stroke-width=".8" fill="none"/>`);
      const note = c => svg('0 0 10 14', `<ellipse cx="3" cy="11" rx="3" ry="2.3" fill="${c}"/><path d="M5.6 11V1.5L9.6 3v2L7.4 4.2V11" fill="${c}"/>`);
      const leaf = c => svg('0 0 10 10', `<path d="M5 0C9 1 10 6 5 10 0 6 1 1 5 0z" fill="${c}"/><path d="M5 1v8" stroke="#7C2D12" stroke-width=".6"/>`);
      const pct = svg('0 0 12 12', `<text x="6" y="10" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="11" fill="#FACC15">%</text>`);
      const COL = ['#F43F5E', '#FACC15', '#3B82F6', '#22C55E', '#A855F7', '#fff'];
      for (let i = 0; i < N; i++) {
        const el = D.createElement('div'); let inner, s;
        if (S.id === 'halloween') { el.className = 'sx-bat'; el.style.cssText = `--y:${Math.round(8 + Math.random() * 40)}vh;--d:${(14 + Math.random() * 14).toFixed(1)}s;--dl:${(-Math.random() * 20).toFixed(1)}s;--dy:${Math.round(-30 + Math.random() * 90)}px;width:${24 + Math.random() * 18}px`; el.innerHTML = bat; wrap.appendChild(el); continue; }
        if (S.id === 'noel') { inner = flake; s = 6 + Math.random() * 9; }
        else if (S.id === 'valentin') { inner = heart(['#F43F5E', '#FB7185', '#E11D48'][i % 3]); s = 10 + Math.random() * 14; }
        else if (S.id === 'nouvelan') { inner = conf(COL[i % COL.length]); s = 7 + Math.random() * 6; }
        else if (S.id === 'musique') { inner = note(['#8B5CF6', '#3B82F6', '#EC4899', '#22C55E'][i % 4]); s = 12 + Math.random() * 10; }
        else if (S.id === 'rentree') { inner = leaf(['#F97316', '#EAB308', '#DC2626', '#92400E'][i % 4]); s = 10 + Math.random() * 10; }
        else if (S.id === 'blackfriday') { inner = pct; s = 12 + Math.random() * 12; }
        else if (S.id === 'paques') { inner = egg(['#C4B5FD', '#FDE68A', '#F9A8D4', '#86EFAC'][i % 4]); s = 12 + Math.random() * 8; }
        else continue;
        el.className = 'sx-p'; el.style.cssText = `--x:${(Math.random() * 100).toFixed(1)}vw;--s:${s.toFixed(1)}px;--d:${(8 + Math.random() * 10).toFixed(1)}s;--dl:${(-Math.random() * 16).toFixed(1)}s;--sw:${(2 + Math.random() * 3).toFixed(1)}s;--dx:${Math.round(-40 + Math.random() * 80)}px;--o:${(.55 + Math.random() * .4).toFixed(2)}`;
        el.innerHTML = inner; wrap.appendChild(el);
      }
      if (wrap.children.length) D.body.appendChild(wrap);
    }

    // pilule : décompte
    if (NOEL_JS) return;
    const pill = D.createElement('div'); pill.className = 'sx-pill'; pill.setAttribute('role', 'status');
    const ICON = {
      noel: svg('0 0 24 24', '<polygon points="12,2 20,20 4,20" fill="#22C55E"/><rect x="10.5" y="20" width="3" height="3" fill="#92400E"/>', 'sx-ic'),
      nouvelan: svg('0 0 24 24', '<polygon points="12,3 19,21 5,21" fill="#8B5CF6"/><circle cx="12" cy="3.5" r="2.5" fill="#FACC15"/>', 'sx-ic'),
      valentin: svg('0 0 24 24', '<path d="M12 21C3 15 1 9 5 5c3-2 6 0 7 3 1-3 4-5 7-3 4 4 2 10-7 16z" fill="#F43F5E"/>', 'sx-ic'),
      paques: svg('0 0 24 24', '<ellipse cx="12" cy="13" rx="7" ry="9" fill="#C4B5FD"/><path d="M5 12q3.5-3 7 0t7 0" stroke="#FDE68A" stroke-width="2" fill="none"/>', 'sx-ic'),
      musique: svg('0 0 24 24', '<ellipse cx="8" cy="18" rx="4.5" ry="3.4" fill="#8B5CF6"/><path d="M12 18V4l9 2.6V10l-5-1.5V18" fill="#3B82F6"/>', 'sx-ic'),
      rentree: svg('0 0 24 24', '<polygon points="12,3 23,9 12,15 1,9" fill="#E5E7EB"/><path d="M6 12v5c0 2 3 4 6 4s6-2 6-4v-5l-6 3z" fill="#9CA3AF"/>', 'sx-ic'),
      blackfriday: svg('0 0 24 24', '<path d="M3 7 8 2h13v18H8z" fill="#FACC15"/><circle cx="7" cy="7" r="1.4" fill="#111827"/><path d="M12 16l6-7" stroke="#111827" stroke-width="1.8" stroke-linecap="round"/>', 'sx-ic'),
      ete: svg('0 0 24 24', '<circle cx="12" cy="12" r="5" fill="#FBBF24"/><g stroke="#FBBF24" stroke-width="2" stroke-linecap="round"><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2 2M17.8 17.8l2 2M4.2 19.8l2-2M17.8 6.2l2-2"/></g>', 'sx-ic'),
      halloween: svg('0 0 24 24', '<ellipse cx="12" cy="14" rx="9" ry="8" fill="#F97316"/><rect x="11" y="3" width="2.5" height="4" fill="#4D7C0F"/><polygon points="7,12 10,12 8.5,9.5" fill="#1C1917"/><polygon points="14,12 17,12 15.5,9.5" fill="#1C1917"/>', 'sx-ic')
    }[S.id];
    const fmt = ms => { const m = Math.floor(ms / 6e4), j = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return j ? `${j} j ${h} h` : h ? `${h} h ${mm} min` : `${mm} min`; };
    const txt = () => {
      const t = Date.now();
      if (S.id === 'ete') return 'Bon été';
      if (S.target && S.target - t > 0) return `${S.label} dans <b>${fmt(S.target - t)}</b>`;
      return { noel: 'Joyeux Noël', nouvelan: `Bonne année ${S.year || ''}`, valentin: 'Joyeuse Saint-Valentin', paques: 'Joyeuses Pâques', halloween: 'Joyeux Halloween', musique: 'Bonne fête de la musique', rentree: 'Bonne rentrée', blackfriday: 'Black Friday : tout est gratuit ici' }[S.id] || '';
    };
    const inner = () => `${ICON}<span>${txt()}</span>`;
    pill.innerHTML = (S.link ? `<a href="${S.link}" title="Ouvrir le calendrier de l’avent">${inner()}</a>` : inner()) + '<button type="button" aria-label="Couper les décors de saison" title="Couper les décors">×</button>';
    D.body.appendChild(pill);
    pill.querySelector('button').addEventListener('click', () => { store.set('sx-season-off', '1'); location.reload(); });
    setInterval(() => { const sp = pill.querySelector('span'); if (sp) sp.innerHTML = txt(); }, 30000);
  });
})();
