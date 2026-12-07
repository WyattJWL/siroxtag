// Salles privées Tome 0 : accès anticipé admin uniquement.
//   GET  ?room=ID              → état de la salle (membres, launched)
//   POST { action:'create' }   → owner → crée une salle, renvoie l'ID
//   POST { action:'join', room, prenom }  → rejoindre sans compte, renvoie token
//   POST { action:'ping', room, token }   → heartbeat guest (toutes les 5s)
//   POST { action:'launch', room }        → owner → lance le compte à rebours
//   POST { action:'ban', room, member_id }→ owner → bannit un membre
import { handle, readBody, send, q, requireUser, HttpError } from './_lib/core.js';
import { randomBytes } from 'node:crypto';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans O,0,I,1
const uid = (n = 6) => Array.from(randomBytes(n), b => CHARS[b % CHARS.length]).join('');
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001F<>]/g, '').trim().slice(0, n);
const ONLINE_MS = 20000; // absent si pas de ping depuis 20 s

async function getRoom(id) {
  const { rows } = await q(
    `select id, launched, launched_at, expires_at from m13_rooms where id = $1`, [id]
  );
  if (!rows.length) throw new HttpError(404, 'Salle introuvable.');
  if (new Date(rows[0].expires_at) < new Date()) throw new HttpError(410, 'Salle expirée.');
  return rows[0];
}

async function ownerOnly(req) {
  const u = await requireUser(req);
  if (u.role !== 'owner') throw new HttpError(403, 'Réservé au compte officiel.');
  return u;
}

export default handle(['GET', 'POST'], async (req, res) => {
  const url = new URL(req.url, 'http://x');

  /* ——— GET : état de la salle ——— */
  if (req.method === 'GET') {
    const id = url.searchParams.get('room');
    if (!id) throw new HttpError(400, 'Paramètre room manquant.');
    const room = await getRoom(id.toUpperCase());
    const { rows: members } = await q(
      `select id, prenom, banned,
              last_ping > now() - interval '20 seconds' as online
       from m13_room_members
       where room_id = $1
       order by joined_at asc`, [room.id]
    );
    return send(res, 200, {
      id: room.id,
      launched: room.launched,
      launched_at: room.launched_at,
      members: members.map(m => ({ id: m.id, prenom: m.prenom, online: m.online, banned: m.banned })),
      online_count: members.filter(m => m.online && !m.banned).length
    });
  }

  /* ——— POST ——— */
  const body = await readBody(req);

  /* créer */
  if (body.action === 'create') {
    await ownerOnly(req);
    // Nettoyer les salles expirées au passage
    await q(`delete from m13_rooms where expires_at < now()`);
    let id, tries = 0;
    do { id = uid(6); tries++; } while (tries < 10 && (await q('select 1 from m13_rooms where id=$1', [id])).rows.length);
    await q(`insert into m13_rooms (id) values ($1)`, [id]);
    return send(res, 201, { id });
  }

  /* rejoindre */
  if (body.action === 'join') {
    const id = clip(body.room, 10).toUpperCase();
    const prenom = clip(body.prenom, 40);
    if (!prenom) throw new HttpError(400, 'Prénom requis.');
    const room = await getRoom(id);
    if (room.launched) throw new HttpError(409, 'Le compte à rebours a déjà été lancé.');
    // Vérifier quota (max 50 membres)
    const { rows: cnt } = await q(`select count(*)::int as n from m13_room_members where room_id=$1 and not banned`, [id]);
    if (cnt[0].n >= 50) throw new HttpError(429, 'Salle pleine.');
    const token = randomBytes(24).toString('hex');
    const { rows } = await q(
      `insert into m13_room_members (room_id, prenom, token) values ($1,$2,$3) returning id`,
      [id, prenom, token]
    );
    return send(res, 201, { member_id: rows[0].id, token });
  }

  /* heartbeat */
  if (body.action === 'ping') {
    const id = clip(body.room, 10).toUpperCase();
    const token = clip(body.token, 60);
    const { rows } = await q(
      `update m13_room_members set last_ping = now()
       where room_id = $1 and token = $2 and not banned
       returning banned`,
      [id, token]
    );
    if (!rows.length) {
      // Vérifie si banni
      const { rows: b } = await q(`select banned from m13_room_members where token=$1`, [token]);
      if (b.length && b[0].banned) return send(res, 200, { banned: true });
      throw new HttpError(404, 'Membre introuvable.');
    }
    const room = await getRoom(id);
    return send(res, 200, { banned: false, launched: room.launched, launched_at: room.launched_at });
  }

  /* lancer */
  if (body.action === 'launch') {
    await ownerOnly(req);
    const id = clip(body.room, 10).toUpperCase();
    await getRoom(id);
    await q(`update m13_rooms set launched=true, launched_at=now() where id=$1`, [id]);
    return send(res, 200, { ok: true });
  }

  /* bannir */
  if (body.action === 'ban') {
    await ownerOnly(req);
    const id = clip(body.room, 10).toUpperCase();
    const member_id = Number(body.member_id);
    if (!Number.isInteger(member_id)) throw new HttpError(400, 'ID invalide.');
    await getRoom(id);
    await q(`update m13_room_members set banned=true where id=$1 and room_id=$2`, [member_id, id]);
    return send(res, 200, { ok: true });
  }

  throw new HttpError(400, 'Action inconnue.');
});
