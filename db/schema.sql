-- Base de données des espaces membres (Siroxtag et Wyatt). PostgreSQL.
-- À exécuter une fois sur la base (par exemple dans la console SQL de Neon).
create extension if not exists pgcrypto;

create table if not exists users (
  id          uuid primary key default gen_random_uuid(),
  pseudo      text not null,
  email       text unique,                -- seulement pour l’inscription par e-mail
  pass_hash   text,                       -- scrypt, jamais le mot de passe en clair
  discord_id  text unique,                -- seulement pour la connexion Discord
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  constraint one_method check (email is not null or discord_id is not null)
);
create unique index if not exists users_pseudo_lower on users (lower(pseudo));

create table if not exists sessions (
  token_hash  text primary key,           -- empreinte SHA-256 du jeton du cookie
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists sessions_user on sessions (user_id);

create table if not exists ideas (
  id          bigserial primary key,
  user_id     uuid not null references users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 160),
  body        text not null default '' check (char_length(body) <= 2000),
  status      text not null default 'idee' check (status in ('idee', 'a-tourner', 'tourne', 'publie')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists ideas_user on ideas (user_id);

create table if not exists scores (
  user_id     uuid not null references users(id) on delete cascade,
  game        text not null,
  best        integer not null check (best >= 0),
  updated_at  timestamptz not null default now(),
  primary key (user_id, game)
);
create index if not exists scores_game on scores (game, best desc);

create table if not exists rate_limits (
  key         text primary key,
  hits        integer not null,
  reset_at    timestamptz not null
);

-- Studio v2 : script, date prévue et vidéo TikTok liée à chaque idée
alter table ideas add column if not exists hook       text not null default '' check (char_length(hook) <= 300);
alter table ideas add column if not exists planned_on date;
alter table ideas add column if not exists video_id   text;
alter table ideas add column if not exists tag        text not null default '' check (char_length(tag) <= 40);
alter table ideas add column if not exists caption    text not null default '' check (char_length(caption) <= 2200);

create table if not exists studio_goals (
  user_id        uuid primary key references users(id) on delete cascade,
  per_week       integer not null default 3 check (per_week between 0 and 50),
  followers      integer check (followers between 0 and 1000000000),
  updated_at     timestamptz not null default now()
);

-- Compte TikTok relié (jetons chiffrés en AES-256-GCM, jamais en clair)
create table if not exists tiktok_accounts (
  user_id        uuid primary key references users(id) on delete cascade,
  open_id        text not null,
  display_name   text not null default '',
  avatar_url     text not null default '',
  access_enc     text not null,
  refresh_enc    text not null,
  access_exp     timestamptz not null,
  refresh_exp    timestamptz not null,
  followers      integer, likes integer, videos integer,
  synced_at      timestamptz,
  created_at     timestamptz not null default now()
);
create table if not exists tiktok_videos (
  user_id        uuid not null references users(id) on delete cascade,
  video_id       text not null,
  title          text not null default '',
  cover_url      text not null default '',
  share_url      text not null default '',
  duration       integer not null default 0,
  posted_at      timestamptz not null,
  views bigint not null default 0, likes bigint not null default 0, comments bigint not null default 0, shares bigint not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (user_id, video_id)
);
-- une photo par jour des chiffres : sert à voir la progression
create table if not exists tiktok_daily (
  user_id        uuid not null references users(id) on delete cascade,
  day            date not null,
  followers      integer, likes bigint, views bigint,
  primary key (user_id, day)
);

-- Badges : rôle (« owner » = le compte officiel Siroxtag, attribué à la main) et compte TikTok certifié
alter table users add column if not exists role text not null default '';
alter table tiktok_accounts add column if not exists verified boolean not null default false;
alter table tiktok_accounts add column if not exists username text not null default '';

-- PROJECT-M13 : où chaque lecteur en est dans la saga
create table if not exists m13_progress (
  user_id    uuid not null references users(id) on delete cascade,
  tome       integer not null check (tome between 1 and 4),
  chap       integer not null check (chap between 1 and 13),
  pct        integer not null default 0 check (pct between 0 and 100),
  done       boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, tome, chap)
);

-- PROJECT-M13 : progression dans le Tome 0 (17 chapitres, hors numérotation 1-4)
create table if not exists m13_progress_t0 (
  user_id    uuid not null references users(id) on delete cascade,
  chap       integer not null check (chap between 1 and 17),
  pct        integer not null default 0 check (pct between 0 and 100),
  done       boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, chap)
);

-- Admin : bannières du site, réglages, dates de sortie précises de PROJECT-M13
create table if not exists site_banners (
  id         bigserial primary key,
  target     text not null check (target in ('siroxtag', 'm13', 'perso')),
  text       text not null check (char_length(text) between 1 and 220),
  link       text not null default '',
  link_label text not null default '',
  tone       text not null default 'info' check (tone in ('info', 'alerte', 'fete')),
  starts_at  timestamptz,
  ends_at    timestamptz,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists site_settings (key text primary key, value text not null);
create table if not exists m13_schedule (
  tome       integer not null,
  chap       integer not null,
  release_at timestamptz not null,
  primary key (tome, chap)
);

-- Tome 0 : salles privées pour l'accès anticipé admin
create table if not exists m13_rooms (
  id          text primary key,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '24 hours'),
  launched    boolean not null default false,
  launched_at timestamptz
);
create table if not exists m13_room_members (
  id          bigserial primary key,
  room_id     text not null references m13_rooms(id) on delete cascade,
  prenom      text not null check (char_length(prenom) between 1 and 40),
  token       text not null unique,
  joined_at   timestamptz not null default now(),
  last_ping   timestamptz not null default now(),
  banned      boolean not null default false
);
create index if not exists room_members_room on m13_room_members (room_id);

-- Tome 0 : déverrouillage global (Pour tout le monde)
create table if not exists m13_config (
  key   text primary key,
  value text not null,
  set_at timestamptz not null default now()
);
