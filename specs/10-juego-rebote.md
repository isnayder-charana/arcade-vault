# SPEC 10 — Juego REBOTE

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Fecha:** 2026-12-26
> **Objetivo:** Añadir REBOTE como juego jugable del catálogo en `/games/rebote/play`, portando `references/started-games/04-arkanoid/`, con sus puntuaciones en el leaderboard real.

---

## Por qué existe este spec

El juego de referencia `references/started-games/04-arkanoid/` funciona como página HTML suelta. Usa variables globales, un spritesheet, HUD propio y pantallas propias de pausa, derrota y victoria. Nada de eso encaja en la plataforma.

La referencia tiene además dos límites que este port corrige:

- **La pala no permite apuntar.** Solo invierte la velocidad vertical, así que la pelota puede entrar en un bucle sin romper los bloques que quedan.
- **La puntuación tiene un máximo bajo.** El juego acaba en el nivel 5 con 2.080 puntos (208 bloques × 10). Todos los que lo completaran empatarían en el ranking.

El título, la portada, los colores y los textos son propios de Arcade Vault. No se usa el nombre comercial de la referencia en la app.

---

## Alcance

**Dentro:**

- Motor en `lib/engines/rebote/`: pala, pelota, paredes, bloques, 3 vidas, 5 patrones de bloques, saque con `Espacio`, ángulo de rebote según el punto de impacto en la pala, niveles sin fin con velocidad creciente y explosión de bloques.
- Registro `rebote` en `ENGINES` (`lib/engines/index.ts`).
- Portada `cover-rebote` en `app/arcade-theme.css`, diseñada con `/frontend-design`.
- Migración `add_game_rebote`: fila en `games` con `playable = true` y `max_score = 1000000`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- HUD de la plataforma con puntuación, vidas y nivel vía `onStats`.
- Fin de partida en el modal "FIN DEL JUEGO", con guardado real vía `saveScoreAction`.
- Pausa con botón, `P`, `Escape` y al ocultar la pestaña. FIN y JUGAR DE NUEVO.
- Formas neón en el canvas. Canvas lógico 800×600 escalado por CSS.

**Fuera de alcance (para specs futuros):**

- Cambios en el contrato de motor, el HUD, `GamePlayer` o `GameCanvas`.
- Cambios en ASTEROIDES y CAÍDA.
- Puntuaciones de ejemplo en `scores`.
- Control con ratón, que el original sí tiene, y controles táctiles.
- Sonido: los dos MP3 de la referencia no se copian.
- El selector de nivel del original en la pausa.
- La pantalla de victoria del original: la partida solo acaba al perder las 3 vidas o con FIN.
- El spritesheet de la referencia.
- Power-ups, bloques de varios golpes, varias pelotas y otras mecánicas que no están en `game.js`.
- Soporte móvil más allá del escalado.
- Modificar `references/`: es solo lectura.
- Tests automatizados.

---

## Modelo de datos

No hay tablas ni columnas nuevas. Se añade una fila a `games`.

### Fila del catálogo

```sql
-- supabase/migrations/<timestamp>_add_game_rebote.sql
-- SPEC 10: añade REBOTE al catálogo como juego jugable.
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('rebote', 'REBOTE', 'Devuelve la pelota y derriba el muro bloque a bloque.', 'Una pala, una pelota y un muro de neón. Elige el ángulo de cada rebote, rompe todos los bloques y no dejes caer la pelota. Cada muro llega más rápido que el anterior.', 'ARCADE', 'cover-rebote', 'yellow', 3, true, 1000000);
```

### Motor

```
lib/engines/rebote/
  engine.ts      // createReboteEngine: estado, loop, input, dibujo
  entities.ts    // Paddle, Ball, Block y Explosion: movimiento, colisiones, ángulo de rebote
  constants.ts   // W, H, medidas, velocidades, puntos, PALETTE, GLOW
  levels.ts      // LEVELS: los 5 patrones de levels.js, con tipos explícitos
```

No hay assets que cargar: el motor empieza al montarse.

### Constantes

| Constante              | Valor                        | Origen                                   |
| ---------------------- | ---------------------------- | ---------------------------------------- |
| `W`, `H`               | `800`, `600`                 | `game.js` y plataforma                   |
| `PADDLE_W`, `PADDLE_H` | `81`, `14` px                | `game.js`                                |
| `PADDLE_Y`             | `560`                        | `game.js`                                |
| `PADDLE_SPEED`         | `400` px/s                   | `game.js`                                |
| `PADDLE_CATCH`         | `8` px bajo la pala          | `game.js`                                |
| `BALL_SIZE`            | `16` px, colisión cuadrada   | `game.js`                                |
| `BASE_VX`, `BASE_VY`   | `200`, `-300` px/s           | `game.js`. Velocidad total: unos `360,6` |
| `BLOCK_W`, `BLOCK_H`   | `64`, `24` px                | `game.js`                                |
| `BLOCKS_X`, `BLOCKS_Y` | `80`, `80`                   | `game.js`. Parrilla de 10×6 centrada     |
| `LIVES`                | `3`                          | `game.js`                                |
| `EXPLOSION_MS`         | `150` ms                     | `spritesheet.js`                         |
| `BLOCK_POINTS`         | `10` × nivel                 | `game.js`, con multiplicador nuevo       |
| `LEVEL_SPEED_STEP`     | `1.1` por nivel              | `levels.js`, sin redondear               |
| `MAX_SPEED_FACTOR`     | `2`, unos `721` px/s         | Nuevo. Se alcanza en el nivel 9          |
| `MAX_BOUNCE_ANGLE`     | `60°` respecto a la vertical | Nuevo                                    |
| `MAX_STEP`             | `8` px por subpaso           | Nuevo: media pelota                      |
| `MAX_DT`               | `0.05` s                     | Plataforma                               |

La pala mide 81 px según `game.js`. El `CLAUDE.md` de la referencia dice 162 px, pero está desactualizado.

`MAX_SPEED_FACTOR` es una propuesta: se revisa al aprobar el spec.

### Niveles

| Patrón | Forma                  | Bloques | Niveles    |
| ------ | ---------------------- | ------- | ---------- |
| 1      | Parrilla completa 10×6 | 60      | 1, 6, 11…  |
| 2      | Pirámide centrada      | 40      | 2, 7, 12…  |
| 3      | Tablero de ajedrez     | 30      | 3, 8, 13…  |
| 4      | Filas con huecos       | 39      | 4, 9, 14…  |
| 5      | Marco con cruz central | 39      | 5, 10, 15… |

- Patrón del nivel `n`: `LEVELS[(n − 1) % 5]`.
- Factor de velocidad del nivel `n`: `min(2, 1.1^(n − 1))`.
- Las posiciones y los colores de cada bloque son los de `levels.js`, con los colores traducidos a la paleta neón.

### Colores

| Elemento        | Nombre en `levels.js` | Valor     |
| --------------- | --------------------- | --------- |
| Pala            | —                     | `#f5ff00` |
| Pelota          | —                     | `#e6e9ff` |
| Bloque naranja  | `red`                 | `#ff8a00` |
| Bloque amarillo | `yellow`              | `#f5ff00` |
| Bloque cyan     | `cyan`                | `#00f5ff` |
| Bloque magenta  | `magenta`             | `#ff006e` |
| Bloque violeta  | `hotpink`             | `#a64dff` |
| Bloque verde    | `green`               | `#00ff88` |
| Bloque azul     | `gray`                | `#2e7bff` |

Naranja, violeta y azul son los mismos valores que usa CAÍDA, y viven en la `PALETTE` de cada motor. No se añaden tokens a `app/arcade-theme.css`. El reparto es una propuesta: se revisa al aprobar el spec.

### Convenciones

- **Controles:** mantener `←` o `→` mueve la pala, sin salir del canvas. `Espacio` saca. `P` y `Escape` alternan la pausa. `Espacio`, `P` y `Escape` ignoran `e.repeat`.
- **Saque:** al empezar, tras perder una vida y al cambiar de nivel, la pelota queda pegada al centro de la pala y se mueve con ella. `Espacio` la lanza hacia arriba a la derecha, con la dirección del original (`200`, `-300`) y la velocidad del nivel. Con la pelota en vuelo, `Espacio` no hace nada.
- **Aviso de saque:** mientras la pelota está pegada, el canvas muestra `ESPACIO PARA SACAR`. Es información de juego, no HUD. El texto es una propuesta: se revisa al aprobar el spec.
- **Rebote en la pala:** el ángulo depende de la distancia entre el centro de la pelota y el de la pala. En el centro sale vertical, y en los extremos a 60° hacia ese lado. La variación es lineal. La velocidad total no cambia.
- **Rebote en paredes:** los laterales invierten la velocidad horizontal y el techo invierte la vertical.
- **Rebote en bloques:** siempre invierte la velocidad vertical, como el original. La pelota vuelve a su posición del subpaso anterior. Cada subpaso rompe un bloque como máximo.
- **Subpasos:** cada fotograma divide el movimiento para que la pelota no avance más de `MAX_STEP` px entre comprobaciones de colisión.
- **Puntuación:** cada bloque suma `10 × nivel`. La primera vuelta de 5 niveles suma 5.810 puntos.
- **Vidas:** se pierde una cuando la pelota sale por abajo (`y > 600`). Los bloques rotos siguen rotos y la pala no se mueve de sitio.
- **Cambio de nivel:** inmediato, al romper el último bloque. Se vacían las explosiones y las vidas se conservan.
- **Fin de partida:** al perder la tercera vida.
- **Explosión:** al romperse, el bloque deja de colisionar en ese instante. En su lugar se dibujan fragmentos neón de su color durante 150 ms. No afectan a la pelota.
- **HUD:** `onStats({ score, lives, level })`. Se llama al crear el motor y después solo cuando cambia algún valor.
- **Orden al terminar:** el motor envía las estadísticas finales, con `lives: 0`, antes de llamar a `onGameOver`. `GamePlayer` muestra y guarda la puntuación del último `onStats`.
- **`onGameOver`:** una sola vez. `end()` no lo dispara.
- **Canvas:** no dibuja puntuación, vidas, nivel, panel de pausa ni texto de fin de partida.
- **Teclado:** `←`, `→` y `Espacio` llevan `preventDefault()`, también en las repeticiones. El motor ignora el teclado con el foco en `input`, `textarea` o `button`. `pause()` y `resume()` limpian las teclas pulsadas.
- **Pausa automática:** con `visibilitychange`. Al volver no se reanuda sola.
- **Estado:** todo dentro del closure de `createReboteEngine`, sin globales. No hay reinicio por teclado.

---

## Plan de implementación

Antes de escribir código Next-específico, revisar en `node_modules/next/dist/docs/` lo relativo a Client Components, `"use cache"` y `generateStaticParams` con `cacheComponents`.

1. **Constantes, niveles y reglas.** Crear `lib/engines/rebote/constants.ts`, `levels.ts` y `entities.ts` con los 5 patrones, el movimiento, las colisiones y el ángulo de rebote. Verificación: `pnpm lint` y `pnpm build` pasan, y los patrones tienen 60, 40, 30, 39 y 39 bloques.
2. **Motor.** Crear `lib/engines/rebote/engine.ts` con el loop, el input, el saque, la puntuación, las vidas, los niveles, la pausa y el dibujo, según `lib/engines/types.ts`. Todavía no se registra. Verificación: `pnpm lint` y `pnpm build` pasan.
3. **Portada.** Crear `.cover-rebote` en el bloque "Cover art generators" de `app/arcade-theme.css`, junto a `.cover-caida`. Se diseña con `/frontend-design`: CSS puro, línea vectorial neón con amarillo dominante, pala, pelota y muro, sin imágenes externas. Verificación: la clase existe y las portadas de ASTEROIDES y CAÍDA se ven igual.
4. **Catálogo.** `pnpm db:new add_game_rebote` con el SQL del modelo de datos. Revisar el archivo antes de aplicar. Después, `pnpm db:push` y `pnpm db:types`. Verificación: `select * from games where id = 'rebote'` devuelve la fila con `playable = true`. `/games` muestra REBOTE con su portada, y `/games/rebote/play` muestra la arena decorativa.
5. **Registro.** Añadir `rebote: createReboteEngine` a `ENGINES`. Verificación: en `/games/rebote/play` se juega con teclado, el HUD muestra puntuación, vidas y nivel, y al perder la tercera vida se abre el modal.
6. **Leaderboard.** No hay código nuevo. Jugar una partida real y guardarla con el nombre del jugador. Verificación: la puntuación aparece en el Salón de la Fama, en los récords recientes de la home y en la ficha, sin reiniciar el servidor.
7. **Ajustes finales.** Comprobar pausa, FIN, JUGAR DE NUEVO, SALIR, foco del teclado y escalado, y corregir lo que falle dentro de `lib/engines/rebote/`. Verificación: `pnpm lint` y `pnpm build` pasan, y se cumplen los criterios de aceptación.

Los pasos 4 y 5 van en el mismo despliegue. Entre ambos, REBOTE tendría `playable = true` con la arena decorativa y se podrían guardar puntuaciones simuladas.

---

## Criterios de aceptación

**Plataforma y catálogo**

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores y genera `/games/rebote` y `/games/rebote/play`.
- [x] La migración `add_game_rebote` está versionada en `supabase/migrations/` y registrada en el remoto.
- [x] Ninguna migración anterior tiene cambios (`git status`).
- [x] `games` tiene la fila `rebote` con `playable = true` y `max_score = 1000000`.
- [x] `/games` muestra REBOTE en la posición 3 con la portada `cover-rebote`, y el filtro ARCADE la muestra.

**Mecánica**

- [x] Mantener `←` o `→` mueve la pala, que no sale del canvas.
- [x] Al empezar, la pelota está pegada a la pala, se mueve con ella y se ve `ESPACIO PARA SACAR`.
- [x] `Espacio` lanza la pelota y el aviso desaparece. Con la pelota en vuelo, `Espacio` no cambia nada.
- [x] La pelota rebota en los laterales y en el techo.
- [x] Golpear con el lado izquierdo de la pala envía la pelota a la izquierda, y con el derecho, a la derecha.
- [x] El ángulo de salida de la pala nunca supera 60° respecto a la vertical, y la velocidad total no cambia al rebotar (revisión de código).
- [x] Un bloque golpeado desaparece, muestra fragmentos de su color y deja de colisionar al instante.
- [x] Un bloque suma 10 puntos en el nivel 1 y 20 en el nivel 2.
- [x] Al romper el último bloque se carga el nivel siguiente, con la pelota pegada a la pala y las mismas vidas.
- [x] Los niveles 1 a 5 muestran parrilla, pirámide, ajedrez, filas con huecos y marco con cruz.
- [x] El nivel 6 usa el patrón 1, y el factor de velocidad no pasa de 2 (revisión de código).
- [x] La pelota no avanza más de 8 px entre comprobaciones de colisión (revisión de código).
- [x] Al caer la pelota se pierde una vida, los bloques rotos siguen rotos y la pelota vuelve a la pala.

**HUD y fin de partida**

- [x] Al empezar, el HUD muestra puntuación `0`, 3 vidas y nivel `01`.
- [x] El HUD muestra la puntuación, las vidas y el nivel reales de la partida.
- [x] El canvas no dibuja puntuación, vidas, nivel, panel de pausa ni texto de fin de partida.
- [x] Al perder la tercera vida se abre "FIN DEL JUEGO", con la misma puntuación que el HUD.
- [x] GUARDAR PUNTUACIÓN guarda la fila con `game_id = 'rebote'`, y aparece en el Salón de la Fama, los récords recientes y la ficha sin reiniciar el servidor.
- [x] Llamar a `saveScoreAction` con `gameId: "rebote"` y `score: 1000001` devuelve `PUNTUACIÓN NO VÁLIDA` y no inserta nada.
- [x] JUGAR DE NUEVO reinicia con el patrón 1 completo, puntuación `0`, 3 vidas y nivel `01`.

**Pausa, teclado y ciclo de vida**

- [x] El botón PAUSA y las teclas `P` y `Escape` congelan y reanudan la partida.
- [x] Con la partida en pausa, las flechas no mueven la pala y `Espacio` no saca.
- [x] Pausar con una flecha pulsada, soltarla y reanudar no deja la pala moviéndose sola.
- [x] Cambiar de pestaña pausa la partida, y al volver sigue en pausa.
- [x] El botón FIN abre el modal con la puntuación actual.
- [x] Escribir las iniciales en el modal no afecta al juego.
- [x] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [x] Tras pulsar SALIR, el loop se detiene y no quedan listeners del juego (DevTools).
- [x] El canvas se ve en 4:3 sin deformarse al cambiar el ancho de la ventana.

**Sin efectos en el resto**

- [x] ASTEROIDES y CAÍDA se juegan igual que antes.
- [x] `lib/engines/types.ts`, `lib/engines/asteroides/`, `lib/engines/caida/`, `components/game-player.tsx` y `components/game-canvas.tsx` no tienen cambios (`git status`).
- [x] `references/` no tiene cambios (`git status`).

---

## Decisiones

- **Sí:** título REBOTE e id `rebote`. **No:** el nombre de la referencia: es una marca comercial. **No:** MURALLA ni DEMOLICIÓN: REBOTE describe mejor la mecánica.
- **Sí:** color amarillo y categoría ARCADE. **No:** verde. Amarillo distingue el juego de ASTEROIDES (cyan) y CAÍDA (magenta).
- **Sí:** posición 3, la siguiente libre. **No:** mover los juegos existentes.
- **Sí:** ángulo según el punto de impacto en la pala. **No:** el rebote simple del original: no deja apuntar y puede bloquear la partida.
- **Sí:** mantener la inversión vertical en todos los golpes a bloques, como el original. **No:** detectar golpes laterales: el ángulo de la pala ya da control suficiente.
- **Sí:** los 5 patrones se repiten sin fin. **No:** terminar en el nivel 5, con o sin bonus: habría un máximo fijo y empates en el ranking.
- **Sí:** tope de velocidad ×2. **No:** crecimiento sin límite: con la pala a 400 px/s, el juego acabaría siendo imposible de seguir.
- **Sí:** `10 × nivel` por bloque. **No:** 10 fijos: los niveles rápidos valdrían lo mismo que el primero.
- **Sí:** `max_score = 1000000`. Alcanzarlo exige completar unos 69 niveles.
- **Sí:** saque con `Espacio`. **No:** saque automático del original: no da tiempo a prepararse.
- **Sí:** aviso `ESPACIO PARA SACAR` en el canvas. **No:** dejarlo sin aviso: la pelota parada parecería un fallo.
- **Sí:** solo teclado. **No:** ratón: es un cambio de plataforma y va en su propio spec.
- **Sí:** explosión de 150 ms con fragmentos neón. **No:** los fotogramas del spritesheet.
- **Sí:** formas vectoriales neón. **No:** copiar el spritesheet: es arte de un tercero que pide créditos y no encaja con la plataforma.
- **No:** sonido: sería el primer juego que lo tiene, y la plataforma no ofrece un botón de silencio.
- **No:** selector de nivel en la pausa: permite inflar puntuaciones, necesita ratón y choca con el panel "EN PAUSA" de la plataforma.
- **Sí:** subpasos de 8 px. **No:** una comprobación por fotograma, como el original: a velocidad alta, la pelota podría atravesar la pala o un bloque.

---

## Riesgos

| Riesgo                                                                                        | Mitigación                                                                                                                       |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `db push` aplica directo al remoto compartido                                                 | Revisar la migración antes de aplicar. Solo inserta una fila.                                                                    |
| La caché de `"use cache"` no muestra el juego nuevo                                           | Reiniciar el servidor de desarrollo. En producción, la migración va con despliegue.                                              |
| Con la fila creada y el motor sin registrar, se pueden guardar puntuaciones simuladas         | Los pasos 4 y 5 van en el mismo despliegue. No guardar partidas entre ambos.                                                     |
| La pelota atraviesa la pala o un bloque a velocidad alta o con fotogramas lentos              | Subpasos de 8 px y `dt` limitado a 50 ms.                                                                                        |
| La pelota rebota en vertical sin fin con la pala quieta y ningún bloque encima                | Aceptado: basta mover la pala para cambiar el ángulo.                                                                            |
| `shadowBlur` en 60 bloques por fotograma baja el rendimiento                                  | Brillo solo en la pala, la pelota y las explosiones. Si los bloques lo necesitan, dibujarlos en un canvas aparte y reutilizarlo. |
| La pala a 400 px/s no alcanza la pelota en niveles altos                                      | El tope ×2 limita la dificultad. El valor se revisa al aprobar el spec.                                                          |
| El modal muestra una puntuación atrasada, porque `GamePlayer` ignora el valor de `onGameOver` | El motor llama a `onStats` antes que a `onGameOver`. Hay un criterio de aceptación.                                              |

---

## Qué **no** está en este spec

- Cambios de plataforma: contrato de motor, HUD, `GamePlayer` y `GameCanvas`.
- Control con ratón y controles táctiles.
- Sonido.
- Selector de nivel y pantalla de victoria.
- Power-ups, bloques de varios golpes y varias pelotas.
- Puntuaciones de ejemplo.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
