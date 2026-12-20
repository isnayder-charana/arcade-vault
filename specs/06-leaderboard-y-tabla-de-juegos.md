# SPEC 06 — Leaderboard y tabla de juegos

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 04, SPEC 05
> **Fecha:** 2026-12-20
> **Objetivo:** Mover el catálogo de juegos a una tabla `games` de Supabase y guardar las puntuaciones en una tabla `scores`, para que el Salón de la Fama, el récord y las partidas de cada juego y los récords recientes de la home muestren datos reales.

---

## Por qué existe este spec

Hoy todo lo que la plataforma enseña sobre puntuaciones es inventado. El catálogo es la constante `GAMES` de `lib/games.ts`, con `best` y `plays` fijos. El Salón de la Fama genera filas con `seededScores` (`lib/scores.ts`). Los récords recientes de la home son `RECENT_SCORES` (`lib/home.ts`). `saveScore` del `SessionProvider` guarda en memoria y se pierde al recargar.

SPEC 04 dejó Supabase conectado con 0 tablas. SPEC 05 dejó ASTEROIDES jugable de verdad. Este spec une las dos cosas: catálogo en base de datos y puntuaciones persistentes. Auth real sigue fuera: se guarda con nombre o iniciales, como hasta ahora.

---

## Alcance

**Dentro:**

- Migración con las tablas `public.games` y `public.scores`, sus políticas RLS y las vistas `public.leaderboard` y `public.game_stats`.
- Migración de seed: los juegos actuales de `GAMES` (mismo orden) y 12 puntuaciones de ejemplo por juego, marcadas con `is_seed = true`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- Cliente `lib/supabase/public.ts`: publishable key sin cookies, para lecturas dentro de `"use cache"`.
- `lib/games.ts`: `getGames()` y `getGame(id)` leen de Supabase con `"use cache"`. Se elimina la constante `GAMES`.
- `lib/leaderboard.ts`: `getLeaderboards()`, `getRecentScores()` y tipos de ranking.
- Server Action `saveScoreAction` en `app/games/[id]/play/actions.ts`: valida e inserta con el cliente admin, e invalida la caché con `updateTag("scores")`.
- Server Action `getPlayerBestAction` en `app/salon-de-la-fama/actions.ts`: mejor marca y rango real de un nombre en un juego.
- Biblioteca, ficha, página de juego, home y Salón de la Fama leen el catálogo de Supabase.
- Récord (`best`) y partidas (`plays`) de tarjeta y ficha calculados desde `scores`.
- Salón de la Fama: podio y tabla con el top 10 real por juego, y "TU MEJOR MARCA" con la mejor marca y el rango reales del usuario mock.
- Récords recientes de la home: las 7 últimas puntuaciones reales.
- Modal "FIN DEL JUEGO": guardado real con estados guardando, guardado y error con reintento. Solo en juegos con `playable = true`.
- `app/error.tsx` con mensaje arcade y botón REINTENTAR, diseñado con `/frontend-design`.
- Estados vacíos en el Salón de la Fama y en los récords recientes cuando no hay puntuaciones.
- Eliminar `lib/scores.ts`, `RECENT_SCORES` y el guardado en memoria del `SessionProvider` (`scores`, `saveScore`).

**Fuera de alcance (para specs futuros):**

- Auth real y `user_id` en `scores`. El usuario sigue siendo el mock de `components/session-provider.tsx`.
- Rate limit, verificación de partidas en servidor o cualquier anti-trampa más allá de la validación básica.
- Contar partidas no guardadas.
- `TOP_PLAYERS` de la home y el resto de datos inventados de `lib/home.ts` salvo el número de juegos.
- Realtime: el ranking no se actualiza solo sin recargar.
- Panel de administración para editar el catálogo.
- Paginación del ranking más allá del top 10.
- Borrar las puntuaciones de ejemplo (`is_seed`). Se hará con un `DELETE` cuando haya datos reales suficientes.
- Juegos reales para el resto del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Tablas

```sql
-- supabase/migrations/<timestamp>_games_scores.sql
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
```

### RLS

- `games` y `scores` con RLS activado.
- Política `select` para `anon` y `authenticated` en las dos tablas.
- Sin políticas de `insert`, `update` ni `delete`. Solo el cliente admin (secret key) escribe, desde la Server Action.

### Vistas

```sql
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
```

### Seed

```sql
-- supabase/migrations/<timestamp>_seed_games_scores.sql
-- 1. Un INSERT en games por cada entrada actual de GAMES, con position 1..N en el mismo orden.
--    asteroides: playable = true, max_score = 10000000. Resto: playable = false, max_score = null.
-- 2. 12 INSERT por juego en scores con is_seed = true:
--    nombres distintos de la lista PLAYERS de lib/scores.ts, puntuaciones y fechas
--    generadas con el algoritmo de seededScores, escritas como valores literales.
--    created_at entre 2026-01-01 y 2026-12-19.
```

Los valores del seed se generan una vez y quedan literales en el SQL. La migración no depende de código de la app.

### Tipos en la app

```ts
// lib/games.ts
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  playable: boolean;
  best: number | null; // null → se muestra "---"
  plays: number; // se formatea con formatPlays: 12400 → "12.4K"
}

export async function getGames(): Promise<Game[]>; // ordenados por position
export async function getGame(id: string): Promise<Game | null>;
export function formatPlays(plays: number): string;
// CATS, GameCategory, GameColor y buttonColorClass se mantienen.
```

```ts
// lib/leaderboard.ts
export interface LeaderboardRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa"
}

export interface RecentScore {
  name: string;
  gameId: string;
  gameTitle: string;
  color: GameColor;
  score: number;
  createdAt: string; // ISO
}

export async function getLeaderboards(): Promise<
  Record<string, LeaderboardRow[]>
>; // top 10 por juego
export async function getRecentScores(limit?: number): Promise<RecentScore[]>; // por defecto 7
```

```ts
// app/games/[id]/play/actions.ts
"use server";
export type SaveScoreResult = { ok: true } | { ok: false; error: string };
export async function saveScoreAction(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult>;

// app/salon-de-la-fama/actions.ts
("use server");
export async function getPlayerBestAction(
  gameId: string,
  name: string,
): Promise<LeaderboardRow | null>;
```

Convenciones:

- Lecturas con `"use cache"` y `createPublicClient()` de `lib/supabase/public.ts`. Nunca `lib/supabase/server.ts` dentro de `"use cache"`: lee cookies.
- Tags de caché: `getGames` y `getGame` llevan `cacheTag("games", "scores")`, porque incluyen `best` y `plays`. `getLeaderboards` y `getRecentScores` llevan `cacheTag("scores")`.
- `saveScoreAction` llama a `updateTag("scores")` tras insertar.
- Validación de `saveScoreAction`, en este orden:
  - `name`: `trim()`, `toUpperCase()`, 1 a 10 caracteres, regex `^[\p{L}\p{N} _.\-]+$` con flag `u`.
  - `score`: entero, `>= 0`.
  - `gameId`: existe en `games` y `playable = true`.
  - `score <= max_score` del juego.
  - Cada fallo devuelve `{ ok: false, error }` con un mensaje en mayúsculas para el modal. No lanza excepción.
- Mensajes de error del modal: `NOMBRE NO VÁLIDO`, `JUEGO NO DISPONIBLE`, `PUNTUACIÓN NO VÁLIDA`, `NO SE PUDO GUARDAR`.
- `getPlayerBestAction` consulta `leaderboard` con `game_id` y `name` exactos, tras `trim()` y `toUpperCase()`.
- Fechas `dd/mm/aaaa` con `toLocaleDateString("es-ES")`. Récords recientes: tiempo relativo ("hace 5 min") calculado en el cliente con `Intl.RelativeTimeFormat("es")`, para que no se congele en la caché.
- `formatPlays` usa `Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 })`.
- Si una consulta a Supabase devuelve error, la función de lectura lanza `Error` y lo recoge `app/error.tsx`.

---

## Plan de implementación

Antes de escribir código Next-específico, leer en `node_modules/next/dist/docs/` `app/api-reference/directives/use-cache.md`, `app/api-reference/functions/cacheTag.md`, `cacheLife.md`, la referencia de `updateTag`, la de `error.tsx` y la de `generateStaticParams` con `cacheComponents`.

1. **Esquema.** `pnpm db:new games_scores` con tablas, índices, RLS y vistas del modelo de datos. `pnpm db:push`. Verificación: `list_tables` del MCP muestra `games` y `scores` con RLS activado. `get_advisors` de seguridad no marca las vistas como `security definer`.
2. **Seed.** Generar los valores literales y crear `pnpm db:new seed_games_scores`. `pnpm db:push`. Verificación: `select count(*) from games` coincide con `GAMES.length`. `select count(*) from scores where is_seed` da `12 × juegos`.
3. **Tipos y cliente público.** `pnpm db:types` y crear `lib/supabase/public.ts`. Ningún archivo lo usa todavía. Verificación: `database.types.ts` incluye `games`, `scores`, `leaderboard` y `game_stats`. `pnpm build` pasa.
4. **Catálogo desde Supabase.** Reescribir `lib/games.ts` con `getGames`, `getGame` y `formatPlays`, y eliminar `GAMES`. Adaptar `app/games/page.tsx` (pasa `games` a `Library`), `app/games/[id]/page.tsx`, `app/games/[id]/play/page.tsx` (incluido `generateStaticParams`), `app/page.tsx` (vista previa y número de juegos) y `components/game-card.tsx` (`best` nulo → `---`). El Salón de la Fama recibe `games` por props, todavía con filas inventadas. Verificación: biblioteca, ficha, juego y home se ven igual que antes, salvo récord y partidas, que salen de `game_stats`.
5. **Error visible.** Crear `app/error.tsx` con `/frontend-design`. Verificación: con `NEXT_PUBLIC_SUPABASE_URL` apuntando a una URL inválida, `/games` muestra el error y REINTENTAR vuelve a intentar la carga. Restaurar la variable.
6. **Guardado real.** Crear `app/games/[id]/play/actions.ts` con `saveScoreAction`. Conectar el modal de `components/game-player.tsx` con `useTransition`: botón deshabilitado mientras guarda, toast al guardar, mensaje de error y reintento al fallar. En juegos con `playable = false` el modal no muestra el input ni GUARDAR PUNTUACIÓN, y sí el texto `ESTE JUEGO AÚN NO GUARDA PUNTUACIONES`. Quitar `scores` y `saveScore` de `SessionProvider`. Verificación: una partida de ASTEROIDES guardada aparece en `scores` con `is_seed = false`. En `/games/rocas/play` no hay botón de guardar.
7. **Salón de la Fama real.** Crear `lib/leaderboard.ts` (`getLeaderboards`) y `app/salon-de-la-fama/actions.ts`. `app/salon-de-la-fama/page.tsx` pasa `games` y `leaderboards` a `HallOfFame`. Podio y tabla usan el top 10 real. Con menos de 3 filas, los huecos del podio muestran `---`. Sin filas, la tabla muestra `SIN PUNTUACIONES TODAVÍA. ¡SÉ EL PRIMERO!`. "TU MEJOR MARCA" llama a `getPlayerBestAction` al cambiar de pestaña o de usuario, y si no hay marca muestra `SIN MARCA EN <JUEGO>`. Eliminar `lib/scores.ts`. Verificación: guardar una puntuación que entra en el top 10 la muestra en su posición tras volver al Salón de la Fama.
8. **Récords recientes.** Añadir `getRecentScores` a `lib/leaderboard.ts`, conectarlo en `app/page.tsx` con tiempo relativo en el cliente y eliminar `RECENT_SCORES` de `lib/home.ts`. Sin puntuaciones muestra `SIN RÉCORDS RECIENTES`. Verificación: una puntuación recién guardada aparece la primera en la home con `hace <1 min` o equivalente.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores y genera `/games/<id>` y `/games/<id>/play` para cada fila de `games`.
- [x] El remoto tiene las tablas `games` y `scores` con RLS activado, y las vistas `leaderboard` y `game_stats`.
- [x] Las migraciones `games_scores` y `seed_games_scores` están versionadas en `supabase/migrations/` y registradas en el remoto.
- [x] `games` contiene los mismos juegos que tenía `GAMES`, en el mismo orden.
- [x] Solo `asteroides` tiene `playable = true`.
- [x] Cada juego tiene exactamente 12 filas con `is_seed = true`.
- [x] Un `insert` en `scores` con la publishable key falla por RLS.
- [x] Un `select` en `games` y en `leaderboard` con la publishable key funciona.
- [x] `git grep "GAMES\b"` no encuentra la constante en el código de la app.
- [x] `lib/scores.ts` no existe y `RECENT_SCORES` no existe en `lib/home.ts`.
- [x] `SessionProvider` ya no expone `scores` ni `saveScore`.
- [x] Biblioteca, home, ficha y página de juego muestran los juegos en el orden de `position`.
- [x] La tarjeta y la ficha muestran como récord el `max(score)` del juego y como partidas su número de filas en `scores`.
- [x] Un juego sin puntuaciones muestra récord `---` y partidas `0`.
- [x] Guardar una puntuación de ASTEROIDES inserta una fila con el nombre en mayúsculas y `is_seed = false`.
- [x] Tras guardar, el Salón de la Fama, la ficha y la home reflejan la nueva puntuación sin reiniciar el servidor.
- [x] El botón GUARDAR PUNTUACIÓN está deshabilitado mientras guarda, y no se puede guardar dos veces la misma partida.
- [x] Guardar con un nombre vacío o solo de espacios muestra `NOMBRE NO VÁLIDO` y no inserta nada.
- [x] Llamar a `saveScoreAction` con `gameId: "rocas"` devuelve `JUEGO NO DISPONIBLE` y no inserta nada.
- [x] Llamar a `saveScoreAction` con `score` negativo, decimal o mayor que `max_score` devuelve `PUNTUACIÓN NO VÁLIDA` y no inserta nada.
- [x] Con Supabase inaccesible, guardar muestra `NO SE PUDO GUARDAR` y permite reintentar.
- [x] En juegos con `playable = false` el modal no muestra el input ni el botón de guardar, y sí `ESTE JUEGO AÚN NO GUARDA PUNTUACIONES`.
- [x] El Salón de la Fama muestra como máximo 10 filas por juego, ordenadas por puntuación descendente.
- [x] Un mismo nombre aparece una sola vez por juego en el Salón de la Fama, con su mejor marca.
- [x] Con dos marcas iguales, la más antigua tiene mejor rango.
- [x] Un juego sin puntuaciones muestra `---` en el podio y `SIN PUNTUACIONES TODAVÍA. ¡SÉ EL PRIMERO!` en la tabla.
- [x] Con usuario mock logueado, "TU MEJOR MARCA" muestra su mejor marca real, su rango real y la fecha real.
- [x] Con usuario mock sin marcas en el juego, se muestra `SIN MARCA EN <JUEGO>`.
- [x] Sin usuario logueado, la fila "TU MEJOR MARCA" no se muestra.
- [x] La home muestra las 7 puntuaciones más recientes con jugador, juego, puntuación y tiempo relativo.
- [x] Con `NEXT_PUBLIC_SUPABASE_URL` inválida, `/games` muestra `app/error.tsx` con el botón REINTENTAR (prueba manual, se revierte).
- [x] La consola del navegador no muestra errores de hidratación en `/`, `/games` ni `/salon-de-la-fama`.
- [x] `lib/supabase/admin.ts` solo se importa desde archivos `"use server"` o servidor.

---

## Decisiones

- **Sí:** tabla `games` completa en Supabase como única fuente del catálogo. **No:** tabla mínima con los textos en código: dos fuentes que se desincronizan.
- **No:** mantener `GAMES` como respaldo si cae Supabase. Mismo motivo. Se acepta que sin Supabase la app muestra un error.
- **Sí:** guarda cualquiera con nombre o iniciales, invitado incluido. **No:** esperar a Auth para tener ranking real.
- **Sí:** escribir solo desde una Server Action con el cliente admin. **No:** política RLS de `insert` pública: cualquiera podría insertar con la publishable key desde el navegador.
- **Sí:** validación básica en servidor (nombre, rango de score, juego jugable, `max_score`). **No:** rate limit ni verificación de partida en este spec.
- **Sí:** solo los juegos con `playable = true` guardan. **No:** guardar las puntuaciones simuladas de los juegos sin motor: ensuciarían el ranking.
- **Sí:** columna `playable` en `games`. **No:** que la Server Action importe `ENGINES`: arrastraría el código de los motores al servidor. Consecuencia aceptada: al añadir un motor hay que poner `playable = true` en una migración.
- **Sí:** columna `max_score` por juego como tope de validación.
- **Sí:** seed con puntuaciones de ejemplo, para que el Salón de la Fama no se vea vacío. Marcadas con `is_seed` para borrarlas después con un `DELETE`.
- **Sí:** valores del seed literales en el SQL. **No:** generarlos con `random()` en la migración: no sería reproducible.
- **Sí:** `plays` = número de puntuaciones guardadas, seed incluido. **No:** contador de partidas terminadas: otra escritura en cada game over.
- **Sí:** ranking con la mejor marca por nombre, top 10, empate para la más antigua. **No:** todas las partidas: un jugador podría llenar el top.
- **Sí:** vistas `leaderboard` y `game_stats` con `security_invoker = true`. **No:** vistas por defecto, que se saltan RLS.
- **Sí:** `"use cache"` con `cacheTag` e invalidación con `updateTag` al guardar. **No:** lecturas dinámicas en cada visita.
- **Sí:** cliente público sin cookies para las lecturas cacheadas. **No:** `lib/supabase/server.ts`, que lee cookies y no se puede usar dentro de `"use cache"`.
- **Sí:** el Salón de la Fama recibe todos los top 10 de una vez y cambia de pestaña en el cliente. **No:** `searchParams` por pestaña: obligaría a renderizar la página de forma dinámica.
- **Sí:** "TU MEJOR MARCA" por nombre del usuario mock con `getPlayerBestAction`. Se sustituye por `user_id` en el spec de Auth.
- **Sí:** tiempo relativo de los récords recientes calculado en el cliente. **No:** calcularlo en servidor: quedaría congelado en la caché.
- **Sí:** errores de lectura a `app/error.tsx`. Errores de guardado en el propio modal, con reintento.

---

## Riesgos

| Riesgo                                                                                        | Mitigación                                                                                                                               |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Puntuaciones falsas enviadas llamando a la Server Action a mano                               | Validación de juego, rango y `max_score`. Riesgo aceptado hasta un spec de anti-trampa.                                                  |
| Spam de envíos sin rate limit                                                                 | Aceptado en este spec. Las filas se pueden borrar desde el dashboard.                                                                    |
| Nombres ofensivos en el ranking                                                               | Aceptado. Se borran a mano desde el dashboard. Sin filtro de palabras en este spec.                                                      |
| Suplantación: cualquiera puede guardar con el nombre de otro                                  | Aceptado hasta Auth. "TU MEJOR MARCA" puede mostrar marcas de otra persona con el mismo nombre.                                          |
| `generateStaticParams` consulta Supabase en el build: sin red o sin variables, el build falla | Documentado. El build ya necesita `.env.local` desde SPEC 04.                                                                            |
| Un juego nuevo en `games` no tiene página hasta el siguiente build                            | Aceptado: el catálogo solo cambia por migración, que va con despliegue.                                                                  |
| La caché sirve datos viejos tras editar `games` desde el dashboard                            | Las ediciones del catálogo van por migración y despliegue. Una edición manual se ve al expirar `cacheLife` o en el siguiente despliegue. |
| Mezclar puntuaciones de ejemplo con reales confunde al jugador                                | Marcadas con `is_seed`. Se borran con `delete from scores where is_seed` cuando haya datos reales.                                       |
| `distinct on` y `row_number()` lentos con muchas filas                                        | Índice `(game_id, score desc, created_at asc)`. Revisar con `get_advisors` de rendimiento si el volumen crece.                           |
| Hidratación distinta por el tiempo relativo de la home                                        | El tiempo relativo se calcula en un `useEffect` del cliente. El HTML inicial muestra la fecha absoluta.                                  |
| `db push` aplica directo al remoto compartido                                                 | Revisar las dos migraciones antes de `db push`. El seed solo inserta.                                                                    |

---

## Qué **no** está en este spec

- Auth real y `user_id` en las puntuaciones.
- Rate limit y anti-trampa avanzado.
- Contador de partidas no guardadas.
- `TOP_PLAYERS` real en la home.
- Realtime en el ranking.
- Panel de administración del catálogo.
- Paginación del ranking.
- Borrado de las puntuaciones de ejemplo.
- Juegos reales para el resto del catálogo.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
