# SPEC 07 — Eliminar datos de prueba

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 05, SPEC 06
> **Fecha:** 2026-12-21
> **Objetivo:** Dejar en la plataforma solo los juegos jugables y las puntuaciones reales, borrando de Supabase los juegos sin motor y el seed, y sustituyendo los datos inventados de la home por datos reales.

---

## Por qué existe este spec

SPEC 06 movió el catálogo y las puntuaciones a Supabase, pero dejó datos de prueba a propósito. Hoy `games` tiene 9 juegos y solo `asteroides` tiene `playable = true`. Los otros 8 no tienen motor y solo muestran la arena decorativa. `scores` tiene 108 filas `is_seed = true` (12 por juego) y 2 filas de prueba con el nombre `PRUEBA06`, guardadas al verificar SPEC 06. La única puntuación real es `KATO` (4280) en `asteroides`.

En el código siguen datos inventados en la home: `TOP_PLAYERS`, el stat "MILES DE PARTIDAS" y un texto de `FEATURES` que nombra juegos que van a desaparecer.

SPEC 06 ya preveía borrar el seed "con un `DELETE` cuando haya datos reales". Este spec lo hace y limpia todo lo demás.

---

## Alcance

**Dentro:**

- Migración nueva `remove_test_data` que:
  - Borra de `games` todas las filas salvo `asteroides`. El `on delete cascade` borra sus puntuaciones.
  - Borra de `scores` las filas con `is_seed = true`.
  - Borra de `scores` las filas con `name = 'PRUEBA06'`.
  - Elimina la columna `scores.is_seed`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- Bloque "TOP JUGADORES" de la home con el top 5 real, con estado vacío.
- Stat de partidas de la home con el total real de puntuaciones guardadas.
- Texto genérico en la feature "JUEGOS CLÁSICOS" de `FEATURES`.
- Eliminar `TOP_PLAYERS` de `lib/home.ts`.
- Eliminar de `app/arcade-theme.css` las portadas de los juegos borrados: `.cover-bricks`, `.cover-tetro`, `.cover-snake`, `.cover-glot`, `.cover-invaders`, `.cover-rocas`, `.cover-rana` y `.cover-duelo`.

**Fuera de alcance (para specs futuros):**

- Juegos reales nuevos. Cada uno llegará con su motor y su fila en `games` vía migración.
- Estado "PRÓXIMAMENTE" para juegos sin motor.
- Editar las migraciones de SPEC 06 (`games_scores` y `seed_games_scores`): ya están aplicadas en el remoto.
- Editar los specs anteriores. Sus criterios sobre el seed quedan superados por este spec.
- Cambiar `FEATURES` más allá de la descripción de "JUEGOS CLÁSICOS", `PRICING_PERKS`, `FAQ` o el stat "GLOBAL RANKING".
- Modificar `references/`: es solo lectura.
- Auth real, rate limit y anti-trampa.
- Tests automatizados.

---

## Modelo de datos

### Migración

```sql
-- supabase/migrations/<timestamp>_remove_test_data.sql
-- SPEC 07: elimina los juegos sin motor, el seed y las puntuaciones de prueba.

-- 1. Juegos sin motor. El cascade borra sus puntuaciones.
delete from public.games where id <> 'asteroides';

-- 2. Puntuaciones de ejemplo de SPEC 06.
delete from public.scores where is_seed;

-- 3. Puntuaciones de prueba guardadas al verificar SPEC 06.
delete from public.scores where name = 'PRUEBA06';

-- 4. La columna ya no tiene uso.
alter table public.scores drop column is_seed;
```

Estado esperado tras la migración:

- `games`: 1 fila, `asteroides`, `position = 1`, `playable = true`.
- `scores`: solo puntuaciones reales. Hoy, 1 fila: `KATO`, 4280, `asteroides`.
- Las vistas `leaderboard` y `game_stats` no cambian: no usan `is_seed`.

### Top jugadores

```ts
// lib/leaderboard.ts
export interface TopPlayer {
  rank: number; // 1..5
  name: string;
  score: number;
}

export async function getTopPlayers(limit?: number): Promise<TopPlayer[]>; // por defecto 5
```

- Mejor marca por nombre entre todos los juegos. Un nombre aparece una sola vez.
- Orden: `score` descendente. Empate: gana la marca más antigua.
- Lee de la vista `leaderboard`, con `"use cache"`, `createPublicClient()` y `cacheTag("scores")`.
- Si la consulta devuelve error, lanza `Error` y lo recoge `app/error.tsx`.
- `TopPlayer` se mueve de `lib/home.ts` a `lib/leaderboard.ts`, con `player` renombrado a `name`.

### Stats de la home

```ts
// lib/home.ts
export function homeStats(gamesCount: number, totalPlays: number): HomeStat[];
// → [
//   { value: String(gamesCount), unit: "JUEGOS", sub: "Y CONTANDO" },
//   { value: formatPlays(totalPlays), unit: "PARTIDAS", sub: "GUARDADAS EN EL RANKING" },
//   { value: "GLOBAL", unit: "RANKING", sub: "COMPITE CON EL MUNDO" },
// ]
```

- `totalPlays` es la suma de `plays` de los juegos que devuelve `getGames()`. No hay consulta nueva.

### Texto de FEATURES

```ts
// lib/home.ts → FEATURES[0].desc
"Arcades clásicos reinventados con estética neón. Empezamos con Asteroides y vendrán más.";
```

El texto es una propuesta: se revisa al aprobar el spec.

Convenciones:

- Título del bloque: `▸ TOP JUGADORES`, sin "· HOY".
- Estado vacío del bloque: `SIN JUGADORES TODAVÍA`, con el mismo estilo que `SIN RÉCORDS RECIENTES`.
- Puntuaciones con `toLocaleString("es-ES")`, como ahora.

---

## Plan de implementación

Antes de escribir código Next-específico, releer en `node_modules/next/dist/docs/` `app/api-reference/directives/use-cache.md` y `app/api-reference/functions/cacheTag.md`.

1. **Migración.** `pnpm db:new remove_test_data` con el SQL del modelo de datos. Revisar el archivo antes de aplicar. `pnpm db:push`. Verificación: `select count(*) from games` da `1`. `select count(*) from scores where name = 'PRUEBA06'` da `0`. `list_tables` del MCP muestra `scores` sin `is_seed`.
2. **Tipos.** `pnpm db:types`. Verificación: `database.types.ts` no contiene `is_seed`. `pnpm build` pasa y solo genera `/games/asteroides` y `/games/asteroides/play`.
3. **Top jugadores real.** Añadir `TopPlayer` y `getTopPlayers` a `lib/leaderboard.ts`. Conectarlo en `app/page.tsx` con el título y el estado vacío de las convenciones. Eliminar `TOP_PLAYERS` y su tipo de `lib/home.ts`. Verificación: la home muestra `KATO` con 4280 en el puesto `#01`.
4. **Stats y FEATURES.** Cambiar `homeStats` a `homeStats(gamesCount, totalPlays)` y su llamada en `app/page.tsx`. Sustituir la descripción de "JUEGOS CLÁSICOS". Verificación: la home muestra `1 JUEGOS` y el total real de partidas.
5. **Portadas huérfanas.** Eliminar de `app/arcade-theme.css` las 8 clases de portada de los juegos borrados, con todas sus reglas y pseudo-elementos. Verificación: `git grep` no encuentra ninguna de las 8 clases en `app/`, `components/` ni `lib/`. `.cover-asteroides` y `.cover-bg` siguen.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores y solo genera `/games/asteroides` y `/games/asteroides/play` como páginas de juego.
- [x] La migración `remove_test_data` está versionada en `supabase/migrations/` y registrada en el remoto.
- [x] Las migraciones `games_scores` y `seed_games_scores` no tienen cambios (`git status`).
- [x] `games` tiene una sola fila: `asteroides`, con `playable = true`.
- [x] `scores` no tiene la columna `is_seed`.
- [x] `scores` no tiene filas con `name = 'PRUEBA06'`.
- [x] La fila de `KATO` con 4280 en `asteroides` sigue en `scores`.
- [x] `lib/supabase/database.types.ts` no contiene `is_seed`.
- [x] `/games` muestra solo ASTEROIDES. Los filtros de categoría sin juegos muestran el estado vacío actual.
- [x] `/games/rocas` y `/games/rocas/play` devuelven 404.
- [x] La vista previa de juegos de la home muestra solo ASTEROIDES.
- [x] El Salón de la Fama muestra una sola pestaña, ASTEROIDES, con solo puntuaciones reales.
- [x] Los récords recientes de la home solo muestran puntuaciones reales.
- [x] El bloque "TOP JUGADORES" de la home muestra el top 5 real, con un nombre por fila.
- [x] Con `scores` vacía, el bloque muestra `SIN JUGADORES TODAVÍA` (comprobado en el código o con una base local, sin vaciar el remoto).
- [x] Guardar una puntuación de ASTEROIDES que entra en el top 5 la muestra en "TOP JUGADORES" sin reiniciar el servidor.
- [x] El stat de partidas de la home muestra la suma real de `plays`, con `formatPlays`.
- [x] El stat de juegos de la home muestra `1`.
- [x] La descripción de "JUEGOS CLÁSICOS" no nombra Bloque Buster, Caída ni Serpentina.
- [x] `git grep "TOP_PLAYERS"` no encuentra resultados en el código de la app.
- [x] `app/arcade-theme.css` no contiene `.cover-bricks`, `.cover-tetro`, `.cover-snake`, `.cover-glot`, `.cover-invaders`, `.cover-rocas`, `.cover-rana` ni `.cover-duelo`.
- [x] ASTEROIDES se sigue jugando y guardando puntuación como en SPEC 06.
- [x] `references/` no tiene cambios (`git status`).

---

## Decisiones

- **Sí:** borrar las filas de los juegos sin motor. **No:** ocultarlos con un filtro `playable = true`: dejaría datos muertos en la BD. **No:** estado "PRÓXIMAMENTE": el catálogo debe mostrar solo juegos reales.
- **Sí:** borrar el seed y las 2 filas `PRUEBA06`. **No:** vaciar `scores`: `KATO` 4280 es una partida real.
- **Sí:** borrar `PRUEBA06` por nombre. **No:** por `id` (109 y 111): los ids dependen del entorno.
- **Sí:** eliminar la columna `is_seed`. **No:** mantenerla por si se siembra otra vez: esquema muerto. Si vuelve a hacer falta, irá en su propia migración.
- **Sí:** migración nueva. **No:** editar `seed_games_scores`: ya está aplicada y desincronizaría el historial del remoto.
- **Sí:** top 5 global con la mejor marca por nombre, sin filtro de fecha. **No:** top de hoy: con poco tráfico estaría casi siempre vacío. **No:** quitar el bloque.
- **Sí:** stat con el total real de puntuaciones guardadas, calculado desde `getGames()`. **No:** consulta nueva: el dato ya llega en `plays`.
- **Sí:** texto genérico en "JUEGOS CLÁSICOS". **No:** listar juegos concretos: se desactualiza con cada juego nuevo.
- **Sí:** borrar las portadas CSS huérfanas. Las de juegos futuros se diseñarán con `/frontend-design` en su spec.

---

## Riesgos

| Riesgo                                                                         | Mitigación                                                                                                        |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `db push` borra datos del remoto compartido y no se puede deshacer             | Revisar la migración antes de aplicar. Los datos borrados son de prueba y siguen en `seed_games_scores` como SQL. |
| Alguien guarda una partida real con el nombre `PRUEBA06` antes de la migración | Aceptado: es un nombre de prueba. Comprobar las filas con ese nombre justo antes de `db push`.                    |
| La caché de `"use cache"` sigue sirviendo los 9 juegos tras la migración       | Reiniciar el servidor de desarrollo y hacer `pnpm build`. En producción, la migración va con despliegue.          |
| Enlaces externos a `/games/<juego-borrado>` dan 404                            | Aceptado: esos juegos nunca fueron jugables.                                                                      |
| La home se ve vacía con un solo juego y una puntuación                         | Aceptado: refleja el estado real. Los estados vacíos ya existen.                                                  |

---

## Qué **no** está en este spec

- Juegos reales nuevos.
- Estado "PRÓXIMAMENTE".
- Edición de las migraciones o specs anteriores.
- Otros cambios de contenido en la home.
- Auth real, rate limit y anti-trampa.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
