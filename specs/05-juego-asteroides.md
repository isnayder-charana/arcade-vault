# SPEC 05 — Juego Asteroides

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-19
> **Objetivo:** Añadir ASTEROIDES como juego nuevo del catálogo, jugable de verdad en `/games/asteroides/play`, portando a TypeScript el juego de `references/started-games/02-asteroids/` e integrándolo con el HUD y el modal de fin de partida de la plataforma.

---

## Por qué existe este spec

Hoy ningún juego del vault es jugable: `components/game-player.tsx` muestra una arena decorativa y una puntuación simulada. El juego de referencia `references/started-games/02-asteroids/` ya funciona como página HTML suelta (`game.js` con canvas, sin dependencias), pero usa globales de `window`, dibuja su propio HUD y su "GAME OVER" en el canvas y no tiene pausa.

Este spec lo convierte en el primer juego real de la plataforma y deja preparado un registro para que los siguientes juegos se monten igual. ASTEROIDES es una entrada nueva del catálogo: **no sustituye a ROCAS**, que sigue como está.

---

## Alcance

**Dentro:**

- Nueva entrada `asteroides` en `GAMES` (`lib/games.ts`), en la **primera posición**.
- Portada nueva `cover-asteroides` en `app/arcade-theme.css`, diseñada con `/frontend-design`.
- Port del juego a TypeScript en `lib/engines/asteroides/`: misma mecánica que `game.js` (nave, rotación, propulsión, disparo, rocas que se parten en 3 tamaños, partículas, 3 vidas con invencibilidad al reaparecer, niveles, power-up de disparo triple).
- Contrato común de motor (`lib/engines/types.ts`) y registro id → motor (`lib/engines/index.ts`).
- Componente `components/game-canvas.tsx` que monta un motor en un `<canvas>` y lo destruye al desmontar.
- `components/game-player.tsx`: si el juego está en el registro, monta el motor real; si no, mantiene la arena decorativa y la puntuación simulada actuales.
- HUD de la plataforma (puntuación, vidas, nivel) alimentado por los eventos del motor.
- Fin de partida en el modal "FIN DEL JUEGO" existente, con guardado vía `saveScore` del `SessionProvider` (en memoria).
- Pausa con el botón PAUSA/REANUDAR, con las teclas `P` y `Escape`, y automática al perder la pestaña el foco.
- Botón FIN: termina la partida y abre el modal con la puntuación actual.
- "JUGAR DE NUEVO": reinicia la partida desde cero.
- Paleta neón de la plataforma dentro del canvas.
- Canvas lógico de 800×600 escalado por CSS al `.crt-screen` (ya es 4:3), sin deformarse.

**Fuera de alcance (para specs futuros):**

- Cambios en ROCAS o en cualquier otro juego del catálogo.
- Juegos reales para el resto del catálogo.
- OVNIs u otras mecánicas que no estén en `game.js`.
- Sonido.
- Controles táctiles y soporte móvil más allá del escalado.
- Persistir puntuaciones en Supabase o alimentar el Salón de la Fama con partidas reales.
- Contador real de partidas (`plays`) o récord real (`best`).
- Modificar `references/started-games/02-asteroids/`: es solo lectura.
- Tests automatizados.

---

## Modelo de datos

### Entrada del catálogo

```ts
// lib/games.ts → GAMES[0]
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Pilota tu nave y pulveriza el campo de asteroides.",
  long: "Una nave solitaria en un espacio sin bordes: lo que sale por un lado vuelve por el otro. Rota, propulsa y dispara para partir las rocas en fragmentos cada vez más pequeños. Atrapa el núcleo 3x para disparar en abanico durante unos segundos.",
  cat: "SHOOTER",
  cover: "cover-asteroides",
  color: "cyan",
  best: 0,
  plays: "0",
}
```

Los textos `short` y `long` son una propuesta: se revisan al aprobar el spec.

### Contrato de motor

```ts
// lib/engines/types.ts
export interface EngineStats {
  score: number;
  lives: number;
  level: number;
}

export interface EngineCallbacks {
  onStats(stats: EngineStats): void; // cada cambio de puntuación, vidas o nivel
  onGameOver(finalScore: number): void; // última vida perdida
  onPauseToggle(): void; // teclas P o Escape
}

export interface GameEngine {
  pause(): void;
  resume(): void;
  end(): void; // detiene el loop sin disparar onGameOver (lo usa el botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

export type CreateEngine = (
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
) => GameEngine;
```

```ts
// lib/engines/index.ts
export const ENGINES: Partial<Record<string, CreateEngine>> = {
  asteroides: createAsteroidesEngine,
};
```

### Motor de ASTEROIDES

```
lib/engines/asteroides/
  engine.ts      // createAsteroidesEngine: estado, loop, input, colisiones
  entities.ts    // Bullet, Asteroid, PowerUp, Ship, Particle
  constants.ts   // W, H, RADII, SPEEDS, POINTS, power-ups, PALETTE
```

Convenciones:

- Constantes de juego iguales a `game.js`: canvas 800×600, `RADII = [0, 16, 30, 50]`, `SPEEDS = [0, 85, 55, 32]`, `POINTS = [0, 100, 50, 20]`, `POWERUP_DROP_CHANCE = 0.15`, `POWERUP_DURATION = 5`, `POWERUP_TTL = 12`, `TRIPLE_SPREAD = 0.18`, `dt` limitado a 50 ms, 3 vidas, nivel 1 con 4 rocas y `3 + nivel` en los siguientes.
- Controles iguales a `game.js`: `←` `→` rotan, `↑` propulsa, `Espacio` dispara. Además `P` y `Escape` alternan la pausa.
- Sin globales: todo el estado vive dentro del closure de `createAsteroidesEngine`. Los listeners de teclado van en `window` y se quitan en `destroy()`.
- Las teclas del juego (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `Space`) llevan `preventDefault()` para que la página no haga scroll, salvo si el foco está en un `input`, `textarea` o `button`.
- Se eliminan del canvas el HUD (`drawHUD`, `drawLifeIcon`) y el overlay "GAME OVER". Tampoco se reinicia con Espacio: el reinicio solo va por "JUGAR DE NUEVO".
- `PALETTE` replica los tokens de `app/arcade-theme.css`: nave `#00f5ff` (cyan), rocas `#ff006e` (magenta), disparos `#f5ff00` (amarillo), power-up `#00ff88` (verde), partículas en magenta y amarillo, fondo `#000`. Trazos con `shadowBlur` para el brillo neón.
- El canvas mantiene `width=800 height=600` y se escala con CSS (`width: 100%; height: 100%`) dentro de `.crt-screen`.
- Pausa automática con `visibilitychange` cuando `document.hidden` es `true`. Al volver no se reanuda sola.

### Flujo de `GamePlayer` con motor

- `ENGINES[game.id]` existe → `<GameCanvas>` dentro de `.crt-screen` en lugar de `.game-arena`, y sin el intervalo de puntuación simulada.
- `onStats` → el reducer actualiza `score`, `lives` y `level` (nueva acción `stats`).
- `onGameOver` → acción `end` → se abre el modal.
- PAUSA/REANUDAR o `onPauseToggle` → acción `togglePause`. `GameCanvas` llama a `pause()` o `resume()` según `paused`.
- FIN → `engine.end()` y acción `end`.
- JUGAR DE NUEVO → acción `restart`. `GameCanvas` se remonta con una `key` nueva (destroy + create).
- Sin motor en el registro → comportamiento actual, sin cambios.

---

## Plan de implementación

Antes de escribir código Next-específico, revisar en `node_modules/next/dist/docs/` lo relativo a Client Components y `useEffect`, por si hay cambios frente a versiones anteriores.

1. **Catálogo y portada.** Añadir la entrada `asteroides` en la primera posición de `GAMES` y crear `.cover-asteroides` en `app/arcade-theme.css` con `/frontend-design`. Verificación: `/games` muestra ASTEROIDES primero con su portada, `/games/asteroides` abre su ficha, la home muestra ASTEROIDES entre los 6 primeros, y `/games/asteroides/play` funciona con la arena decorativa actual.
2. **Contrato y port del motor.** Crear `lib/engines/types.ts` y `lib/engines/asteroides/` (`constants.ts`, `entities.ts` y `engine.ts`) portando `game.js` a TypeScript con las convenciones de arriba. Todavía no se monta en ninguna página. Verificación: `pnpm lint` y `pnpm build` pasan.
3. **Registro y montaje.** Crear `lib/engines/index.ts` y `components/game-canvas.tsx`, y conectar `components/game-player.tsx`: motor real si el id está en `ENGINES`, HUD alimentado por `onStats` y modal al perder la última vida. Verificación: en `/games/asteroides/play` se juega con teclado, el HUD refleja puntuación, vidas y nivel, al perder las 3 vidas se abre el modal, y GUARDAR PUNTUACIÓN y JUGAR DE NUEVO funcionan. `/games/rocas/play` sigue con la arena decorativa.
4. **Pausa y FIN.** Conectar el botón PAUSA/REANUDAR, las teclas `P` y `Escape`, la pausa por `visibilitychange` y el botón FIN. Verificación: la partida se congela y se reanuda con cada método, y FIN abre el modal con la puntuación actual.
5. **Limpieza y verificación final.** Comprobar que salir con SALIR o navegar a otra página no deja el loop ni los listeners activos, y que las flechas y Espacio no hacen scroll durante la partida. Verificación: `pnpm lint` y `pnpm build` pasan y se cumplen los criterios de aceptación.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores y genera `/games/asteroides` y `/games/asteroides/play`.
- [x] ASTEROIDES aparece en primera posición en `/games` y en la home, con la portada `cover-asteroides`.
- [x] La ficha `/games/asteroides` muestra categoría SHOOTER, récord `0` y partidas `0`.
- [x] ROCAS sigue en el catálogo con sus datos y portada originales.
- [x] En `/games/asteroides/play`, `←` y `→` rotan la nave, `↑` propulsa y `Espacio` dispara.
- [x] Las rocas grandes se parten en medianas y las medianas en pequeñas. Valen 20, 50 y 100 puntos.
- [x] Al destruir todas las rocas se pasa de nivel y el HUD muestra el nivel nuevo.
- [x] El HUD de la plataforma muestra la puntuación, las vidas y el nivel reales de la partida.
- [x] El canvas no dibuja HUD propio ni texto "GAME OVER".
- [x] Al perder una vida la nave reaparece parpadeando y es invencible durante ese tiempo.
- [x] El power-up 3x aparece al destruir rocas y activa el disparo triple durante 5 s.
- [x] Al perder la tercera vida se abre el modal "FIN DEL JUEGO" con la puntuación final.
- [x] GUARDAR PUNTUACIÓN guarda la entrada con `game: "asteroides"` vía `saveScore`.
- [x] JUGAR DE NUEVO reinicia con puntuación 0, 3 vidas y nivel 1.
- [x] El botón PAUSA y las teclas `P` y `Escape` congelan y reanudan la partida.
- [x] Cambiar de pestaña pausa la partida, y al volver sigue en pausa.
- [x] El botón FIN abre el modal con la puntuación actual.
- [x] Escribir las iniciales en el modal no mueve la nave ni dispara.
- [x] Las flechas y Espacio no hacen scroll de la página durante la partida.
- [x] Tras pulsar SALIR, el loop se detiene y no quedan listeners de teclado del juego (comprobado en DevTools).
- [x] El canvas se ve en 4:3 sin deformarse al cambiar el ancho de la ventana.
- [x] El juego usa la paleta neón: nave cyan, rocas magenta, disparos amarillos y power-up verde.
- [x] `/games/rocas/play` y el resto de juegos siguen con la arena decorativa y la puntuación simulada.
- [x] `references/started-games/02-asteroids/` no tiene cambios (`git status`).

---

## Decisiones

- **Sí:** ASTEROIDES como juego nuevo del catálogo. **No:** reutilizar la entrada ROCAS. Se decidió mantener ROCAS como está.
- **Sí:** primera posición del catálogo, por ser el primer juego jugable. Consecuencia aceptada: ROCAS, hoy en sexta posición, sale de la vista previa de la home (`GAMES.slice(0, 6)`).
- **Sí:** `best: 0` y `plays: "0"`. **No:** valores inventados como en el resto: el juego es nuevo.
- **Sí:** port a TypeScript con motor sin globales. **No:** cargar `game.js` con `<Script>`: usa globales, no se limpia al salir de la página y no se comunica con el HUD.
- **Sí:** motores en `lib/engines/`. **No:** `lib/games/`, que convive con el archivo `lib/games.ts` y haría ambiguo el import `@/lib/games`.
- **Sí:** registro `ENGINES` id → motor. **No:** condición `if (game.id === "asteroides")` en `GamePlayer`: se ensuciaría con cada juego nuevo.
- **Sí:** HUD y modal de la plataforma. **No:** HUD dentro del canvas: duplicaría la información y rompería la coherencia visual.
- **Sí:** paleta neón de la plataforma. **No:** trazos blancos del original.
- **Sí:** mantener el power-up de disparo triple tal como está en `game.js`.
- **Sí:** pausa con botón, `P` y `Escape`, y automática al ocultar la pestaña. **No:** reiniciar con Espacio tras el game over.
- **Sí:** FIN termina sin confirmación y abre el modal.
- **Sí:** canvas lógico de 800×600 escalado por CSS. **No:** controles táctiles en este spec.
- **Sí:** guardar con `saveScore` en memoria. **No:** Supabase: va en el spec de puntuaciones.
- **Sí:** sin sonido, fiel al original. El audio irá en su propio spec.

---

## Riesgos

| Riesgo                                                                                                                               | Mitigación                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Loop o listeners vivos tras salir de la página (fugas, teclas capturadas en otras páginas)                                           | `destroy()` cancela `requestAnimationFrame` y quita los listeners. `GameCanvas` lo llama en el cleanup del `useEffect`. Criterio de aceptación con DevTools. |
| React Strict Mode monta, desmonta y vuelve a montar en desarrollo, creando dos motores                                               | `GameCanvas` crea el motor dentro del `useEffect` y lo destruye en su cleanup, así que solo queda vivo uno.                                                  |
| Las teclas del juego interfieren con el input de iniciales del modal                                                                 | El motor ignora el teclado si el foco está en `input`, `textarea` o `button`, y está detenido mientras el modal está abierto.                                |
| `preventDefault` de Espacio bloquea botones con foco                                                                                 | Solo se aplica fuera de `input`, `textarea` y `button`.                                                                                                      |
| `onStats` en cada frame provoca renders excesivos                                                                                    | El motor solo llama a `onStats` cuando cambia la puntuación, las vidas o el nivel.                                                                           |
| `dt` enorme al volver de una pestaña oculta                                                                                          | `dt` limitado a 50 ms, como en el original, más la pausa automática por `visibilitychange`.                                                                  |
| El Salón de la Fama usa ASTEROIDES como pestaña por defecto (`GAMES[0]`) y muestra filas inventadas                                  | Comportamiento aceptado: el Salón de la Fama sigue siendo mock hasta el spec de puntuaciones.                                                                |
| Las filas inventadas usan como semilla la longitud del id: `asteroides` y `serpentina` tienen 10 letras y muestran las mismas tablas | Aceptado mientras el Salón de la Fama sea mock. Se resuelve con puntuaciones reales.                                                                         |
