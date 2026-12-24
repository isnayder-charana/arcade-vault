# Contrato de motor

Fuente de verdad: `lib/engines/types.ts`, `lib/engines/index.ts`, `components/game-canvas.tsx` y `components/game-player.tsx`. Si este documento y el código no coinciden, manda el código: léelo y avisa al usuario de la diferencia.

## Tipos

```ts
// lib/engines/types.ts (estado tras SPEC 05)
export interface EngineStats {
  score: number;
  lives: number; // pasa a opcional con el spec de motor genérico
  level: number; // pasa a opcional con el spec de motor genérico
}

export interface EngineCallbacks {
  onStats(stats: EngineStats): void; // solo cuando cambia algún valor
  onGameOver(finalScore: number): void; // fin natural de la partida
  onPauseToggle(): void; // teclas P o Escape, y pausa por visibilitychange
}

export interface GameEngine {
  pause(): void;
  resume(): void;
  end(): void; // detiene el loop sin disparar onGameOver (botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

export type CreateEngine = (
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
) => GameEngine;
```

Con el motor genérico, un juego sin vidas o sin niveles no envía ese campo y el HUD oculta la casilla. Hasta que exista, el spec del juego depende de él (ver Fase 3 de `SKILL.md`).

## Registro

```ts
// lib/engines/index.ts
export const ENGINES: Partial<Record<string, CreateEngine>> = {
  asteroides: createAsteroidesEngine,
  "<id>": create<Id>Engine, // una línea por juego nuevo
};
```

`GamePlayer` monta el motor real si `ENGINES[game.id]` existe. Si no, enseña la arena decorativa. Nunca se añade una condición por id.

## Estructura de un motor

```
lib/engines/<id>/
  engine.ts      // create<Id>Engine: estado, loop, input, colisiones
  entities.ts    // clases o funciones de las entidades del juego
  constants.ts   // W, H, constantes de juego, PALETTE, GLOW
  levels.ts      // opcional: niveles portados de levels.js
```

Referencia: `lib/engines/asteroides/`.

## Reglas del motor

- **Sin globales.** Todo el estado vive en el closure de `create<Id>Engine`.
- **Canvas lógico 800×600.** El motor fija `canvas.width = 800` y `canvas.height = 600`. CSS lo escala (`.game-canvas` en `app/arcade-theme.css`). Si el juego original tiene otro tamaño, se centra o se reescala el dibujo dentro de 800×600, sin deformar.
- **Loop con `requestAnimationFrame`** y `dt` en segundos limitado (`MAX_DT = 0.05`).
- **`onStats` solo al cambiar.** Guarda los últimos valores enviados y compara antes de llamar.
- **`onGameOver` una sola vez**, al terminar la partida de forma natural. Después el loop se para y la plataforma abre su modal.
- **Estados:** como mínimo `playing`, `gameover` y `ended` (parado por `end()`). `end()` no dispara `onGameOver`.

## Input

- Listeners `keydown` y `keyup` en `window`, y `visibilitychange` en `document`. Todos se quitan en `destroy()`.
- Ignora el teclado si `e.target` es `INPUT`, `TEXTAREA` o `BUTTON` (las iniciales del modal y los botones del HUD).
- Las teclas del juego llevan `preventDefault()` para no hacer scroll.
- `P` y `Escape` llaman a `onPauseToggle()` (sin `e.repeat`). El motor no se pausa solo con ellas: la plataforma cambia `paused` y llama a `pause()` o `resume()`.
- `visibilitychange` con `document.hidden`: el motor llama a `pause()` y después a `onPauseToggle()` para que el botón PAUSA se sincronice. Al volver no se reanuda solo.
- `pause()` y `resume()` limpian el estado de teclas pulsadas.

## Ciclo de vida en la plataforma

- `GameCanvas` crea el motor dentro de un `useEffect` y lo destruye en el cleanup. Así React Strict Mode y `<Activity>` de Next no dejan dos motores vivos.
- JUGAR DE NUEVO remonta `GameCanvas` con una `key` nueva: `destroy()` y motor nuevo desde cero.
- FIN llama a `engine.end()` y abre el modal con la puntuación actual.
- SALIR o navegar a otra página destruye el motor.

## Paleta

`PALETTE` en `constants.ts` usa los tokens neón de `app/arcade-theme.css`: cyan `#00f5ff`, magenta `#ff006e`, amarillo `#f5ff00`, verde `#00ff88`, fondo `#000`. Trazos con `shadowBlur` (`GLOW`). El color principal del jugador suele coincidir con el `color` del juego en el catálogo.
