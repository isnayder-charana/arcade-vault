# SPEC 09 — Juego CAÍDA

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Fecha:** 2026-12-24
> **Objetivo:** Añadir CAÍDA como juego jugable del catálogo en `/games/caida/play`, portando `references/started-games/03-tetris/`, con sus puntuaciones en el leaderboard real.

---

## Por qué existe este spec

El juego de referencia `references/started-games/03-tetris/` funciona como página HTML suelta. Usa variables globales, un panel lateral propio, pantallas de pausa y fin propias, y un tema claro/oscuro guardado en `localStorage`. Nada de eso encaja en la plataforma.

CAÍDA es el segundo juego real del vault y el primero sin vidas. SPEC 08 hizo opcionales `lives` y `level` para este caso y dejó pendiente comprobar en el navegador que el HUD oculta la casilla "Vidas". Este spec incluye esa comprobación.

El título, la portada, los colores y los textos son propios de Arcade Vault. No se usa el nombre comercial de la referencia en la app.

---

## Alcance

**Dentro:**

- Motor en `lib/engines/caida/`: tablero de 10×20, 7 piezas, rotación horaria con desplazamiento junto a la pared, bajada rápida, caída instantánea, pieza fantasma, vista previa de la siguiente pieza, limpieza de líneas y niveles.
- Registro `caida` en `ENGINES` (`lib/engines/index.ts`).
- Portada `cover-caida` en `app/arcade-theme.css`, diseñada con `/frontend-design`.
- Migración `add_game_caida`: fila en `games` con `playable = true` y `max_score = 10000000`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- HUD de la plataforma con puntuación y nivel vía `onStats`, sin la casilla "Vidas".
- Fin de partida en el modal "FIN DEL JUEGO", con guardado real vía `saveScoreAction`.
- Pausa con botón, `P`, `Escape` y al ocultar la pestaña. FIN y JUGAR DE NUEVO.
- Paleta neón en el canvas. Canvas lógico 800×600 escalado por CSS.

**Fuera de alcance (para specs futuros):**

- Cambios en el contrato de motor, el HUD, `GamePlayer` o `GameCanvas`.
- Cambios en ASTEROIDES.
- Puntuaciones de ejemplo en `scores`.
- La octava pieza del original (la "tuerca" de 3×3 con hueco).
- Mostrar el número de líneas, en el HUD o en el canvas.
- El tema claro/oscuro del original y su `localStorage`.
- Rotación antihoraria, guardar pieza, sorteo por bolsa de 7 piezas, combos y otras mecánicas que no están en `game.js`.
- Sonido, controles táctiles y soporte móvil más allá del escalado.
- Modificar `references/`: es solo lectura.
- Tests automatizados.

---

## Modelo de datos

No hay tablas ni columnas nuevas. Se añade una fila a `games`.

### Fila del catálogo

```sql
-- supabase/migrations/<timestamp>_add_game_caida.sql
-- SPEC 09: añade CAÍDA al catálogo como juego jugable.
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.', 'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.', 'PUZZLE', 'cover-caida', 'magenta', 2, true, 10000000);
```

SPEC 07 borró la fila `caida` del seed antiguo, así que el `id` está libre.

### Motor

```
lib/engines/caida/
  engine.ts      // createCaidaEngine: estado, loop, input, dibujo
  entities.ts    // Piece y Board: sorteo, rotación, colisión, fijado, limpieza de líneas
  constants.ts   // W, H, tablero, PIECES, puntos, velocidad, PALETTE, GLOW
```

### Constantes

| Constante            | Valor                               | Origen                      |
| -------------------- | ----------------------------------- | --------------------------- |
| `W`, `H`             | `800`, `600`                        | Plataforma                  |
| `COLS`, `ROWS`       | `10`, `20`                          | `game.js`                   |
| `BLOCK`              | `30` px                             | `game.js`                   |
| `BOARD_X`, `BOARD_Y` | `250`, `0`                          | Tablero de 300×600 centrado |
| `LINE_SCORES`        | `[0, 100, 300, 500, 800]`           | `game.js`                   |
| `SOFT_DROP_POINTS`   | `1` por fila                        | `game.js`                   |
| `HARD_DROP_POINTS`   | `2` por fila                        | `game.js`                   |
| `LINES_PER_LEVEL`    | `10`                                | `game.js`                   |
| `KICKS`              | `[0, -1, 1, -2, 2]` columnas        | `game.js`                   |
| `GHOST_ALPHA`        | `0.2`                               | `game.js`                   |
| Intervalo de caída   | `max(100, 1000 − (nivel − 1) × 90)` | `game.js`, en ms            |
| `MAX_DT`             | `0.05` s                            | Plataforma                  |

### Colores de las piezas

| Pieza | Color en `PALETTE` | Valor     |
| ----- | ------------------ | --------- |
| I     | magenta            | `#ff006e` |
| O     | cyan               | `#00f5ff` |
| T     | amarillo           | `#f5ff00` |
| S     | naranja            | `#ff8a00` |
| Z     | violeta            | `#a64dff` |
| J     | verde              | `#00ff88` |
| L     | azul               | `#2e7bff` |

Naranja, violeta y azul viven solo en la `PALETTE` del motor. No se añaden tokens a `app/arcade-theme.css`. Los tres valores y el reparto son una propuesta: se revisan al aprobar el spec.

### Convenciones

- **Controles:** `←` y `→` mueven, `↑` o `X` rotan en sentido horario, `↓` baja una fila y `Espacio` suelta la pieza de golpe. `P` y `Escape` alternan la pausa.
- **Repetición:** `←`, `→` y `↓` aceptan `e.repeat`, con la repetición del sistema. Rotar, `Espacio`, `P` y `Escape` ignoran `e.repeat`.
- **Sorteo:** uniforme entre las 7 piezas, con `Math.random()`. Cada pieza aparece en la fila 0, en la columna `floor(COLS / 2) − floor(ancho / 2)`.
- **Fijado:** si `↓` o la caída automática no pueden bajar la pieza, la pieza se fija en ese momento. `Espacio` la baja hasta la posición de la pieza fantasma y la fija.
- **Puntuación por líneas:** `LINE_SCORES[líneas] × nivel`, con el nivel anterior a la limpieza.
- **Nivel:** `floor(líneas / 10) + 1`. El número de líneas es estado interno del motor.
- **Fin de partida:** la pieza nueva colisiona al aparecer. No hay vidas.
- **HUD:** `onStats({ score, level })`, sin `lives`. Se llama al crear el motor y después solo cuando cambia algún valor.
- **Orden al terminar:** el motor envía la puntuación final con `onStats` antes de llamar a `onGameOver`. `GamePlayer` muestra y guarda la puntuación del último `onStats`.
- **`onGameOver`:** una sola vez. `end()` no lo dispara.
- **Vista previa:** a la derecha del tablero, con el rótulo `SIGUIENTE`. Es información de juego, no HUD. El canvas no dibuja puntuación, nivel, líneas ni texto de fin de partida.
- **Teclado:** las flechas y `Espacio` llevan `preventDefault()`, también en las repeticiones ignoradas. El motor ignora el teclado con el foco en `input`, `textarea` o `button`.
- **Pausa automática:** con `visibilitychange`. Al volver no se reanuda sola.
- **Estado:** todo dentro del closure de `createCaidaEngine`, sin globales. No hay reinicio por teclado.

---

## Plan de implementación

Antes de escribir código Next-específico, revisar en `node_modules/next/dist/docs/` lo relativo a Client Components, `"use cache"` y `generateStaticParams` con `cacheComponents`.

1. **Constantes y reglas.** Crear `lib/engines/caida/constants.ts` y `entities.ts` con el tablero, las 7 piezas, la rotación, la colisión, el fijado y la limpieza de líneas. Verificación: `pnpm lint` y `pnpm build` pasan.
2. **Motor.** Crear `lib/engines/caida/engine.ts` con el loop, el input, la puntuación, los niveles, la pausa y el dibujo, según `lib/engines/types.ts`. Todavía no se registra. Verificación: `pnpm lint` y `pnpm build` pasan.
3. **Portada.** Crear `.cover-caida` en el bloque "Cover art generators" de `app/arcade-theme.css`, junto a `.cover-asteroides`. Se diseña con `/frontend-design`: CSS puro, piezas de línea neón con magenta dominante y sin imágenes externas. Verificación: la clase existe y la portada de ASTEROIDES se ve igual.
4. **Catálogo.** `pnpm db:new add_game_caida` con el SQL del modelo de datos. Revisar el archivo antes de aplicar. Después, `pnpm db:push` y `pnpm db:types`. Verificación: `select * from games where id = 'caida'` devuelve la fila con `playable = true`. `/games` muestra CAÍDA con su portada, y `/games/caida/play` muestra la arena decorativa.
5. **Registro.** Añadir `caida: createCaidaEngine` a `ENGINES`. Verificación: en `/games/caida/play` se juega con teclado, el HUD muestra puntuación y nivel sin "Vidas", y al llenar el tablero se abre el modal.
6. **Leaderboard.** No hay código nuevo. Jugar una partida real y guardarla con el nombre del jugador. Verificación: la puntuación aparece en el Salón de la Fama, en los récords recientes de la home y en la ficha, sin reiniciar el servidor.
7. **Ajustes finales.** Comprobar pausa, FIN, JUGAR DE NUEVO, SALIR, foco del teclado y escalado, y corregir lo que falle dentro de `lib/engines/caida/`. Verificación: `pnpm lint` y `pnpm build` pasan, y se cumplen los criterios de aceptación.

Los pasos 4 y 5 van en el mismo despliegue. Entre ambos, CAÍDA tendría `playable = true` con la arena decorativa y se podrían guardar puntuaciones simuladas.

---

## Criterios de aceptación

**Plataforma y catálogo**

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores y genera `/games/caida` y `/games/caida/play`.
- [x] La migración `add_game_caida` está versionada en `supabase/migrations/` y registrada en el remoto.
- [x] Ninguna migración anterior tiene cambios (`git status`).
- [x] `games` tiene la fila `caida` con `playable = true` y `max_score = 10000000`.
- [x] `/games` muestra CAÍDA en la posición 2 con la portada `cover-caida`, y el filtro PUZZLE la muestra.

**Mecánica**

- [x] `←` y `→` mueven la pieza, y `↑` y `X` la rotan en sentido horario.
- [x] Mantener `←`, `→` o `↓` repite el movimiento.
- [x] Mantener `Espacio` suelta una sola pieza. Mantener `↑` o `X` rota una sola vez.
- [x] Una pieza pegada a la pared rota si cabe al desplazarse 1 o 2 columnas.
- [x] `↓` suma 1 punto por fila bajada, y `Espacio` suma 2 puntos por fila recorrida.
- [x] En el nivel 1, limpiar 1, 2, 3 o 4 líneas a la vez suma 100, 300, 500 u 800 puntos.
- [x] Al llegar a 10 líneas el HUD muestra el nivel `02` y las piezas caen más rápido.
- [x] La pieza fantasma marca la fila donde aterriza la pieza actual.
- [x] La pieza dibujada en `SIGUIENTE` es la que aparece a continuación.
- [x] Solo existen las 7 piezas del modelo de datos, cada una con su color (revisión de código).

**HUD y fin de partida**

- [x] Al empezar, el HUD muestra puntuación `0` y nivel `01`.
- [x] El HUD de CAÍDA no muestra la casilla "Vidas" en ningún momento: al cargar, al jugar, al terminar ni al reiniciar.
- [x] El canvas no dibuja puntuación, nivel, líneas ni texto de fin de partida.
- [x] Cuando una pieza nueva no cabe se abre "FIN DEL JUEGO", con la misma puntuación que el HUD.
- [x] GUARDAR PUNTUACIÓN guarda la fila con `game_id = 'caida'`, y aparece en el Salón de la Fama, los récords recientes y la ficha sin reiniciar el servidor.
- [x] Llamar a `saveScoreAction` con `gameId: "caida"` y `score: 10000001` devuelve `PUNTUACIÓN NO VÁLIDA` y no inserta nada.
- [x] JUGAR DE NUEVO reinicia con el tablero vacío, puntuación `0` y nivel `01`.

**Pausa, teclado y ciclo de vida**

- [x] El botón PAUSA y las teclas `P` y `Escape` congelan y reanudan la partida.
- [x] Con la partida en pausa, las teclas del juego no mueven la pieza ni suman puntos.
- [x] Cambiar de pestaña pausa la partida, y al volver sigue en pausa.
- [x] El botón FIN abre el modal con la puntuación actual.
- [x] Escribir las iniciales en el modal, incluida la `X`, no afecta al juego.
- [x] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [x] Tras pulsar SALIR, el loop se detiene y no quedan listeners del juego (DevTools).
- [x] El canvas se ve en 4:3 sin deformarse al cambiar el ancho de la ventana.

**Sin efectos en el resto**

- [x] ASTEROIDES se juega igual y su HUD sigue mostrando "Vidas" y "Nivel".
- [x] `lib/engines/types.ts`, `lib/engines/asteroides/`, `components/game-player.tsx` y `components/game-canvas.tsx` no tienen cambios (`git status`).
- [x] `references/` no tiene cambios (`git status`).

---

## Decisiones

- **Sí:** título CAÍDA e id `caida`. **No:** el nombre de la referencia: es una marca comercial.
- **Sí:** recuperar la categoría PUZZLE, el color magenta y los textos del seed de SPEC 06. Describen la mecánica real, y magenta distingue el juego de ASTEROIDES.
- **Sí:** clase de portada nueva `cover-caida`. **No:** recuperar `cover-tetro`: SPEC 07 la eliminó y su nombre recuerda a la marca.
- **Sí:** posición 2. **No:** posición 1: obligaría a mover ASTEROIDES sin necesidad.
- **Sí:** solo las 7 piezas clásicas. **No:** la "tuerca" de 3×3: su propio `README.md` no la menciona y su hueco central dificulta mucho limpiar líneas.
- **Sí:** las líneas solo determinan el nivel. **No:** mostrarlas: exigiría una casilla nueva en el HUD, que es un cambio de plataforma.
- **Sí:** HUD sin "Vidas". **No:** enviar un número inventado: el juego no tiene vidas.
- **Sí:** un color por pieza, con 3 colores neón propios del motor. **No:** solo los 4 tokens: varias piezas compartirían color.
- **Sí:** tablero centrado a tamaño original, con la siguiente pieza a la derecha. **No:** quitar la vista previa: el juego sería más difícil que el original.
- **Sí:** repetición de tecla solo en `←`, `→` y `↓`. **No:** repetición en todas, como el original: mantener `Espacio` soltaría varias piezas seguidas.
- **Sí:** los controles del original. **No:** `Z` para rotar en sentido antihorario: es una mecánica nueva.
- **Sí:** sorteo uniforme, como el original. **No:** bolsa de 7 piezas: cambia el ritmo y la dificultad del port.
- **Sí:** `max_score = 10000000`. Alcanzarlo exige unas 1.000 líneas limpiadas de 4 en 4. **No:** 1.000.000: una partida excepcional de unas 300 líneas podría superarlo y no se guardaría.
- **Sí:** sin sonido, como el original.

---

## Riesgos

| Riesgo                                                                                        | Mitigación                                                                                                                         |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `db push` aplica directo al remoto compartido                                                 | Revisar la migración antes de aplicar. Solo inserta una fila.                                                                      |
| La caché de `"use cache"` no muestra el juego nuevo                                           | Reiniciar el servidor de desarrollo. En producción, la migración va con despliegue.                                                |
| Con la fila creada y el motor sin registrar, se pueden guardar puntuaciones simuladas         | Los pasos 4 y 5 van en el mismo despliegue. No guardar partidas entre ambos.                                                       |
| `shadowBlur` en hasta 200 celdas por fotograma baja el rendimiento                            | Brillo solo en la pieza actual y la siguiente. Si hace falta brillo en las celdas fijadas, dibujarlas una vez en un canvas aparte. |
| El modal muestra una puntuación atrasada, porque `GamePlayer` ignora el valor de `onGameOver` | El motor llama a `onStats` antes que a `onGameOver`. Hay un criterio de aceptación.                                                |
| Primera prueba en navegador de la ocultación de "Vidas" (SPEC 08)                             | Criterio de aceptación propio. Si falla, se corrige como cambio de plataforma, no dentro de este spec.                             |
| La velocidad de repetición al mantener una tecla depende del sistema de cada jugador          | Aceptado: es el comportamiento del original.                                                                                       |

---

## Qué **no** está en este spec

- Cambios de plataforma: contrato de motor, HUD, `GamePlayer` y `GameCanvas`.
- Contador de líneas visible.
- Octava pieza, guardar pieza, rotación antihoraria y bolsa de 7 piezas.
- Sonido y controles táctiles.
- Puntuaciones de ejemplo.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
