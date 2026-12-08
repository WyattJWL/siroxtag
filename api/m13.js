// PROJECT-M13 : chapitres + salles privées Tome 0.
// GET            : liste des chapitres + progression
// GET ?t=1&c=1   : texte d'un chapitre (compte requis)
// GET ?room=ID   : état d'une salle privée
// POST {t,c,pct,done}          : progression chapitre
// POST {action:'create'|...}   : actions salle privée
import { readFileSync } from 'node:fs';
import { createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { handle, readBody, send, q, HttpError, currentUser, requireUser, limit, clientIp } from './_lib/core.js';

const isOwner = u => !!u && u.role === 'owner';

/* ===================== JETON D'ACCÈS TOME 0 (sans état, anti-skip) =====================
   Prouve que le compte à rebours du chaos a eu le temps de s'écouler, sans table SQL ni
   cookie : signé par HMAC à partir de M13_KEY_T0 (domaine séparé de l'AES utilisé pour
   le contenu). Un visiteur owner authentifié saute directement cette vérification. */
const T0_ANTI_SKIP_MS = 55000;
function t0GateKey() {
  const key = Buffer.from(process.env.M13_KEY_T0 || '', 'base64url');
  if (key.length !== 32) return null;
  return createHmac('sha256', key).update('t0-gate-v1').digest();
}
function signT0Gate(payload) {
  const gk = t0GateKey();
  if (!gk) return null;
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body + '.' + createHmac('sha256', gk).update(body).digest('base64url');
}
function verifyT0Gate(token) {
  const gk = t0GateKey();
  if (!gk || !token) return null;
  const [body, mac] = String(token).split('.');
  if (!body || !mac) return null;
  const expected = createHmac('sha256', gk).update(body).digest('base64url');
  const a = Buffer.from(expected), b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
}

/* ===================== SALLES PRIVÉES ===================== */
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roomUid = (n = 6) => Array.from(randomBytes(n), b => ROOM_CHARS[b % ROOM_CHARS.length]).join('');
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001F<>]/g, '').trim().slice(0, n);

async function getRoom(id) {
  const { rows } = await q(`select id, launched, launched_at, expires_at from m13_rooms where id = $1`, [id]);
  if (!rows.length) throw new HttpError(404, 'Salle introuvable.');
  if (new Date(rows[0].expires_at) < new Date()) throw new HttpError(410, 'Salle expirée.');
  return rows[0];
}

async function handleRoom(req, res) {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET') {
    const id = (url.searchParams.get('room') || '').toUpperCase();
    if (!id) throw new HttpError(400, 'room manquant.');
    const room = await getRoom(id);
    const { rows: members } = await q(
      `select id, prenom, banned, last_ping > now() - interval '20 seconds' as online
       from m13_room_members where room_id = $1 order by joined_at`, [room.id]);
    return send(res, 200, {
      id: room.id, launched: room.launched, launched_at: room.launched_at,
      members: members.map(m => ({ id: m.id, prenom: m.prenom, online: m.online, banned: m.banned })),
      online_count: members.filter(m => m.online && !m.banned).length,
      t0_token: room.launched ? signT0Gate({ kind: 'room', room: room.id, iat: new Date(room.launched_at).getTime() }) : null
    });
  }
  const body = await readBody(req);
  if (body.action === 'create') {
    const u = await requireUser(req);
    if (u.role !== 'owner') throw new HttpError(403, 'Réservé au compte officiel.');
    await q(`delete from m13_rooms where expires_at < now()`);
    let id, tries = 0;
    do { id = roomUid(6); tries++; } while (tries < 10 && (await q('select 1 from m13_rooms where id=$1', [id])).rows.length);
    await q(`insert into m13_rooms (id) values ($1)`, [id]);
    return send(res, 201, { id });
  }
  if (body.action === 'join') {
    const id = clip(body.room, 10).toUpperCase();
    const prenom = clip(body.prenom, 40);
    if (!prenom) throw new HttpError(400, 'Prénom requis.');
    const room = await getRoom(id);
    if (room.launched) throw new HttpError(409, 'Déjà lancé.');
    const { rows: cnt } = await q(`select count(*)::int as n from m13_room_members where room_id=$1 and not banned`, [id]);
    if (cnt[0].n >= 50) throw new HttpError(429, 'Salle pleine.');
    const token = randomBytes(24).toString('hex');
    const { rows } = await q(`insert into m13_room_members (room_id, prenom, token) values ($1,$2,$3) returning id`, [id, prenom, token]);
    return send(res, 201, { member_id: rows[0].id, token });
  }
  if (body.action === 'ping') {
    const id = clip(body.room, 10).toUpperCase();
    const token = clip(body.token, 60);
    const { rows } = await q(`update m13_room_members set last_ping = now() where room_id=$1 and token=$2 and not banned returning banned`, [id, token]);
    if (!rows.length) {
      const { rows: b } = await q(`select banned from m13_room_members where token=$1`, [token]);
      if (b.length && b[0].banned) return send(res, 200, { banned: true });
      throw new HttpError(404, 'Membre introuvable.');
    }
    const room = await getRoom(id);
    return send(res, 200, {
      banned: false, launched: room.launched, launched_at: room.launched_at,
      t0_token: room.launched ? signT0Gate({ kind: 'room', room: room.id, iat: new Date(room.launched_at).getTime() }) : null
    });
  }
  if (body.action === 'launch') {
    const u = await requireUser(req);
    if (u.role !== 'owner') throw new HttpError(403, 'Réservé au compte officiel.');
    const id = clip(body.room, 10).toUpperCase();
    await getRoom(id);
    await q(`update m13_rooms set launched=true, launched_at=now() where id=$1`, [id]);
    return send(res, 200, { ok: true });
  }
  if (body.action === 'ban') {
    const u = await requireUser(req);
    if (u.role !== 'owner') throw new HttpError(403, 'Réservé au compte officiel.');
    const id = clip(body.room, 10).toUpperCase();
    const member_id = Number(body.member_id);
    if (!Number.isInteger(member_id)) throw new HttpError(400, 'ID invalide.');
    await getRoom(id);
    await q(`update m13_room_members set banned=true where id=$1 and room_id=$2`, [member_id, id]);
    return send(res, 200, { ok: true });
  }
  if (body.action === 'unlock_all') {
    const u = await requireUser(req);
    if (u.role !== 'owner') throw new HttpError(403, 'Réservé au compte officiel.');
    await q(`insert into m13_config (key, value) values ('tome0_global_unlock', 'true')
             on conflict (key) do update set value='true', set_at=now()`);
    return send(res, 200, { ok: true });
  }
  if (body.action === 'lock_all') {
    const u = await requireUser(req);
    if (u.role !== 'owner') throw new HttpError(403, 'Réservé au compte officiel.');
    await q(`delete from m13_config where key='tome0_global_unlock'`);
    return send(res, 200, { ok: true });
  }
  throw new HttpError(400, 'Action inconnue.');
}

let BOOK;
const book = () => (BOOK ||= JSON.parse(readFileSync(new URL('../content/m13/book.json', import.meta.url), 'utf8')));

/* ===================== TOME 0 (sans compte) ===================== */
let BOOK0;
const book0 = () => (BOOK0 ||= JSON.parse(readFileSync(new URL('../content/m13/book-t0.json', import.meta.url), 'utf8')));

function decryptT0(blob) {
  const key = Buffer.from(process.env.M13_KEY_T0 || '', 'base64url');
  if (key.length !== 32) throw new HttpError(503, "Le tome 0 n'est pas encore configuré.");
  const [iv, tag, e] = String(blob).split('.').map(x => Buffer.from(x, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(e), d.final()]).toString('utf8'));
}

async function handleT0(req, res) {
  const url = new URL(req.url, 'http://x');
  const B0 = book0();

  if (req.method === 'POST') {
    const u = await requireUser(req);
    const body = await readBody(req);
    const c = Number(body.c);
    if (!B0.meta.some(m => m.c === c)) throw new HttpError(400, 'Chapitre inconnu.');
    const pct = Math.max(0, Math.min(100, Math.round(Number(body.pct) || 0)));
    await q(`insert into m13_progress_t0 (user_id, chap, pct, done) values ($1,$2,$3,$4)
             on conflict (user_id, chap) do update set pct = greatest(m13_progress_t0.pct, excluded.pct), done = m13_progress_t0.done or excluded.done, updated_at = now()`,
      [u.id, c, pct, body.done === true]);
    return send(res, 200, { ok: true });
  }

  const u = await currentUser(req);
  const prog = u ? (await q('select chap as c, pct, done from m13_progress_t0 where user_id=$1', [u.id])).rows : [];
  const progMap = Object.fromEntries(prog.map(p => [p.c, p]));
  const c = Number(url.searchParams.get('c'));
  if (!c) return send(res, 200, {
    user: !!u,
    chapters: B0.meta.map(m => ({ c: m.c, title: m.title, words: m.words, pct: progMap[m.c]?.pct || 0, done: !!progMap[m.c]?.done }))
  });
  const i = B0.meta.findIndex(m => m.c === c);
  if (i < 0) throw new HttpError(404, 'Chapitre inconnu.');
  if (!isOwner(u)) {
    await limit('t0read:' + clientIp(req), 60, 60);
    const gate = verifyT0Gate(req.headers['x-t0-token']);
    if (!gate || Date.now() - Number(gate.iat) < T0_ANTI_SKIP_MS) throw new HttpError(403, 'Accès verrouillé : termine le compte à rebours.');
    if (gate.kind === 'global') {
      const { rows: cfg } = await q(`select value from m13_config where key='tome0_global_unlock'`);
      if (!(cfg.length && cfg[0].value === 'true')) throw new HttpError(403, 'Déverrouillage global désactivé.');
    } else if (gate.kind === 'room') {
      const room = await getRoom(String(gate.room || '')).catch(() => null);
      if (!room || !room.launched) throw new HttpError(403, 'Salle non lancée.');
    } else {
      throw new HttpError(403, 'Jeton invalide.');
    }
  }
  const paras = decryptT0(B0.data['0-' + c]);
  return send(res, 200, {
    c, title: B0.meta[i].title, paras, progress: progMap[c] || null,
    prev: i > 0 ? { c: B0.meta[i - 1].c, title: B0.meta[i - 1].title } : null,
    next: i + 1 < B0.meta.length ? { c: B0.meta[i + 1].c, title: B0.meta[i + 1].title } : null
  });
}
// premier chapitre : jeudi 26 novembre 2026, 7 h (heure de Paris), puis un chapitre par semaine
const WEEK = 7 * 86400e3;
// dates de sortie : date de départ (réglée dans l'admin, sinon M13_START) + une semaine par chapitre, sauf date précise choisie dans l'admin
async function schedule() {
  const [st, ov] = await Promise.all([q("select value from site_settings where key = 'm13_start'"), q('select tome, chap, release_at from m13_schedule')]);
  const start = Date.parse(st.rows[0]?.value || process.env.M13_START || '2026-11-26T06:00:00Z');
  const o = Object.fromEntries(ov.rows.map(r => [r.tome + '-' + r.chap, new Date(r.release_at).getTime()]));
  return i => { const m = book().meta[i]; return new Date(o[m.t + '-' + m.c] ?? start + i * WEEK); };
}

function decrypt(blob) {
  const key = Buffer.from(process.env.M13_KEY || '', 'base64url');
  if (key.length !== 32) throw new HttpError(503, "La saga n'est pas encore configurée.");
  const [iv, tag, e] = String(blob).split('.').map(x => Buffer.from(x, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(e), d.final()]).toString('utf8'));
}

export default handle(['GET', 'POST'], async (req, res) => {
  // Déléguer aux routes salle privée : détection 100 % par URL, jamais par le body
  const urlCheck = new URL(req.url, 'http://x');
  if (urlCheck.searchParams.has('room')) return handleRoom(req, res);
  if (urlCheck.searchParams.has('t0')) return handleT0(req, res);

  const B = book(), now = Date.now(), releaseOf = await schedule();
  if (req.method === 'POST') {
    const u = await requireUser(req);
    await limit('m13:' + u.id, 240, 3600);
    const b = await readBody(req);
    const t = Number(b.t), c = Number(b.c), pct = Math.max(0, Math.min(100, Math.round(Number(b.pct) || 0)));
    if (!B.meta.some(m => m.t === t && m.c === c)) throw new HttpError(400, 'Chapitre inconnu.');
    await q(`insert into m13_progress (user_id, tome, chap, pct, done) values ($1, $2, $3, $4, $5)
             on conflict (user_id, tome, chap) do update set pct = greatest(m13_progress.pct, excluded.pct), done = m13_progress.done or excluded.done, updated_at = now()`,
      [u.id, t, c, pct, b.done === true]);
    return send(res, 200, { ok: true });
  }
  const u = await currentUser(req), url = new URL(req.url, 'http://x');
  const t = Number(url.searchParams.get('t')), c = Number(url.searchParams.get('c'));
  const list = B.meta.map((m, i) => { const open = isOwner(u) || releaseOf(i) <= now; return { t: m.t, c: m.c, open, date: releaseOf(i).toISOString(), title: open ? m.title : null, words: open ? m.words : null }; });
  if (!t || !c) {
    const prog = u ? (await q('select tome as t, chap as c, pct, done from m13_progress where user_id = $1', [u.id])).rows : [];
    const { rows: cfg } = await q(`select value from m13_config where key='tome0_global_unlock'`);
    const tome0_unlocked = cfg.length > 0 && cfg[0].value === 'true';
    return send(res, 200, {
      chapters: list, progress: prog, user: !!u, next: list.filter(x => !x.open).map(x => x.date).sort()[0] || null, tome0_unlocked,
      t0_token: tome0_unlocked ? signT0Gate({ kind: 'global', iat: Date.now() }) : null
    });
  }
  const i = B.meta.findIndex(m => m.t === t && m.c === c);
  if (i < 0) throw new HttpError(404, 'Chapitre inconnu.');
  if (!u) throw new HttpError(401, "Connecte-toi avec ton compte Siroxtag pour lire PROJECT-M13. C'est gratuit.");
  if (!list[i].open) throw new HttpError(403, "Ce chapitre n'est pas encore sorti.");
  const p = (await q('select pct, done from m13_progress where user_id = $1 and tome = $2 and chap = $3', [u.id, t, c])).rows[0] || null;
  send(res, 200, { t, c, title: B.meta[i].title, paras: decrypt(B.data[t + '-' + c]), progress: p,
    prev: i > 0 ? { t: B.meta[i - 1].t, c: B.meta[i - 1].c } : null,
    next: i + 1 < B.meta.length ? { t: B.meta[i + 1].t, c: B.meta[i + 1].c, open: list[i + 1].open, date: list[i + 1].date } : null });
});
