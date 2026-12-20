-- supabase/migrations/20261220230218_games_scores.sql
-- SPEC 06: catálogo de juegos y puntuaciones.
-- Lectura pública por RLS. Escritura solo con la secret key desde la Server Action.

-- Tablas ------------------------------------------------------------------

create table public.games (
  id          text primary key,                -- slug: "asteroides"
  title       text not null,
  short       text not null,
  long        text not null,
  cat         text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover       text not null,                   -- clase CSS: "cover-asteroides"
  color       text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  position    int  not null unique,            -- orden del catálogo, 1 = primero
  playable    boolean not null default false,  -- true solo si tiene motor real
  max_score   int check (max_score > 0),       -- tope de validación; null si no es jugable
  created_at  timestamptz not null default now()
);

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 10),
  score       int  not null check (score >= 0),
  is_seed     boolean not null default false,
  created_at  timestamptz not null default now()
);

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);
create index scores_recent_idx on public.scores (created_at desc);

-- RLS ---------------------------------------------------------------------
-- Solo select. Sin políticas de insert, update ni delete.

alter table public.games enable row level security;
alter table public.scores enable row level security;

create policy "games son públicos"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "scores son públicos"
  on public.scores for select
  to anon, authenticated
  using (true);

-- Vistas ------------------------------------------------------------------

-- Mejor marca por nombre y juego, con rango. Empate: gana la más antigua.
create view public.leaderboard with (security_invoker = true) as
select game_id, name, score, created_at,
       row_number() over (partition by game_id order by score desc, created_at asc) as rank
from (
  select distinct on (game_id, name) game_id, name, score, created_at
  from public.scores
  order by game_id, name, score desc, created_at asc
) best;

-- Récord y partidas por juego. plays = puntuaciones guardadas, seed incluido.
create view public.game_stats with (security_invoker = true) as
select g.id as game_id, max(s.score) as best, count(s.id) as plays
from public.games g
left join public.scores s on s.game_id = g.id
group by g.id;
