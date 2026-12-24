# Integración en la plataforma

Pasos fijos que el plan de implementación del spec debe incluir, en este orden. Cada paso deja el sistema funcionando y lleva su verificación.

## Paso 0 — Docs de Next

Antes de código Next-específico, revisar en `node_modules/next/dist/docs/` lo que toque el spec (Client Components, `useEffect`, `"use cache"`, `generateStaticParams` con `cacheComponents`).

## Paso 1 — Motor

Crear `lib/engines/<id>/` (`constants.ts`, `entities.ts`, `engine.ts` y, si hace falta, `levels.ts`) según `engine-contract.md`. Copiar assets a `public/games/<id>/` si los hay (`assets.md`). Todavía no se registra.

Verificación: `pnpm lint` y `pnpm build` pasan.

## Paso 2 — Portada

Crear `.cover-<id>` en `app/arcade-theme.css`, en el bloque "Cover art generators", junto a `.cover-asteroides`. Se diseña con `/frontend-design`: CSS puro, línea vectorial neón coherente con el canvas del juego, sin imágenes externas. Se usa como `cover-bg cover-<id>` en tarjeta, mini tarjeta y ficha.

Verificación: la clase existe y no rompe ninguna portada existente.

## Paso 3 — Catálogo en Supabase

Migración nueva con `pnpm db:new add_game_<id>`. Revisar el archivo antes de aplicar.

```sql
-- supabase/migrations/<timestamp>_add_game_<id>.sql
-- SPEC NN: añade <TITLE> al catálogo como juego jugable.

insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('<id>', '<TITLE>', '<short>', '<long>', '<CAT>', 'cover-<id>', '<color>', <position>, true, <max_score>);
```

- `position` único: si el juego va delante de otros, la misma migración desplaza los existentes con un `update` antes del `insert`, en dos pasos para no chocar con el `unique` (por ejemplo, sumar 1000 y después restar 999).
- Sin `insert` en `scores`: nada de puntuaciones de ejemplo.
- Comillas simples del texto escapadas como `''`.

Después: `pnpm db:push` y `pnpm db:types`.

Verificación: `select * from games where id = '<id>'` devuelve la fila con `playable = true`. `/games` muestra el juego con su portada y la arena decorativa en `/games/<id>/play` (aún sin motor registrado). Con la caché de `"use cache"`, reiniciar el servidor de desarrollo si no aparece.

## Paso 4 — Registro

Añadir `"<id>": create<Id>Engine` a `ENGINES` en `lib/engines/index.ts`.

Verificación: en `/games/<id>/play` se juega con teclado, el HUD muestra los valores reales y al terminar se abre el modal "FIN DEL JUEGO".

## Paso 5 — Leaderboard

No hay código nuevo: `saveScoreAction`, `leaderboard`, `game_stats`, Salón de la Fama, récords recientes y top jugadores ya funcionan con cualquier juego de `games`.

Verificación: guardar una partida real la muestra en el Salón de la Fama (pestaña del juego), en los récords recientes de la home y en el récord y las partidas de la ficha, sin reiniciar el servidor.

## Paso 6 — Verificación final

- `pnpm lint` y `pnpm build` pasan. El build genera `/games/<id>` y `/games/<id>/play`.
- Pausa con botón, `P`, `Escape` y cambio de pestaña. FIN abre el modal. JUGAR DE NUEVO reinicia desde cero.
- Tras SALIR no quedan loop ni listeners del juego (DevTools).
- Flechas y Espacio no hacen scroll durante la partida. Escribir las iniciales no mueve el juego.
- El canvas se ve 4:3 sin deformar.
- Los demás juegos siguen igual.
- `references/` sin cambios (`git status`).

## Datos de producción

La puntuación guardada en la verificación es una partida real, con el nombre del jugador, y se queda. Los casos de error (`max_score`, nombre no válido) se prueban con llamadas que no insertan nada. No se guardan filas con nombres de prueba como `PRUEBA06`.
