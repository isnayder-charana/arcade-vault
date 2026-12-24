# SPEC 08 — Motor genérico

> **Estado:** Implementado
> **Depende de:** SPEC 05
> **Fecha:** 2026-12-24
> **Objetivo:** Permitir motores de juego sin vidas o sin niveles, haciendo opcionales `lives` y `level` en `EngineStats` y ocultando en el HUD de `GamePlayer` la casilla que el motor no envía.

---

## Por qué existe este spec

SPEC 05 definió el contrato `EngineStats` a la medida de ASTEROIDES, así que exige `lives` y `level`. No todos los juegos tienen las dos cosas: CAÍDA, el siguiente juego previsto, no tiene vidas. Con el contrato actual tendría que inventarse un número y el HUD mostraría un dato falso.

Hacer opcionales los tipos no basta. `GamePlayer` arranca con 3 vidas y nivel 1 fijos, y su reducer mezcla cada `onStats` con el estado anterior. Un motor que omitiera `lives` seguiría mostrando 3 vidas durante toda la partida.

---

## Alcance

**Dentro:**

- `lib/engines/types.ts`: `lives` y `level` pasan a ser opcionales en `EngineStats`. `score` sigue siendo obligatorio.
- `components/game-player.tsx`:
  - Con motor real, `lives` y `level` empiezan sin valor, también después de reiniciar.
  - Cada `onStats` sustituye `score`, `lives` y `level`. Lo que no viene se borra.
  - Las casillas "Vidas" y "Nivel" solo se renderizan si su valor está definido.
- Los juegos sin motor conservan la arena decorativa con 3 vidas y nivel simulado.

**Fuera de alcance (para specs futuros):**

- CAÍDA o cualquier otro juego nuevo.
- Comprobar en el navegador que las casillas se ocultan: se hace en el spec de CAÍDA, el primer motor sin vidas.
- Casillas nuevas en el HUD (líneas, tiempo, combo) o etiquetas configurables por juego.
- Cambios en el motor de ASTEROIDES, en `components/game-canvas.tsx` o en el registro `ENGINES`.
- Eliminar la arena decorativa y la puntuación simulada.
- Cambios de diseño en el HUD o en `app/arcade-theme.css`.
- Actualizar la documentación del contrato en la skill `add-game` (`.claude/skills/add-game/`).
- Tests automatizados.

---

## Modelo de datos

No hay datos persistentes nuevos. Cambian el contrato del motor y el estado interno de `GamePlayer`.

### Contrato de motor

```ts
// lib/engines/types.ts
// Cada envío es una foto completa: el HUD oculta la casilla del campo que falta.
export interface EngineStats {
  score: number;
  lives?: number;
  level?: number;
}
```

`EngineCallbacks`, `GameEngine` y `CreateEngine` no cambian.

### Estado de `GamePlayer`

```ts
// components/game-player.tsx
interface PlayState {
  score: number;
  lives?: number; // sin valor: el HUD no muestra la casilla
  level?: number;
  // paused, over, saved, saveError y run no cambian
}

// Con motor: sin lives ni level. Sin motor: lives 3 y level 1, como hasta ahora.
function initialState(hasEngine: boolean): PlayState;

// La acción restart indica si el juego tiene motor.
type RestartAction = { type: "restart"; hasEngine: boolean };
```

Convenciones:

- `hasEngine` es `Boolean(ENGINES[game.id])`.
- La acción `stats` asigna `score`, `lives` y `level` de forma explícita. No usa `...action.stats`: una propiedad omitida conservaría el valor anterior.
- Una casilla se oculta solo con `undefined`. El valor `0` es válido: `lives: 0` sigue mostrando `—`.
- Ocultar significa no renderizar el `div.hud-stat`. No se usa CSS ni se reserva el hueco.
- Un motor debe llamar a `onStats` al crearse, para que sus casillas aparezcan al empezar. ASTEROIDES ya lo hace.

---

## Plan de implementación

1. **Estado y HUD de `GamePlayer`.** Hacer opcionales `lives` y `level` en `PlayState`. Sustituir `INITIAL` por `initialState(hasEngine)` en `useReducer` y en la acción `restart`, y actualizar las dos llamadas a `restart` (cleanup del `useLayoutEffect` y botón JUGAR DE NUEVO). Asignar los campos de forma explícita en la acción `stats`. Renderizar "Vidas" y "Nivel" solo si su valor no es `undefined`. Verificación: `pnpm lint` y `pnpm build` pasan, y ASTEROIDES muestra 3 vidas y nivel 01 al empezar y al reiniciar.
2. **Contrato.** Hacer opcionales `lives` y `level` en `EngineStats`, con el comentario del modelo de datos. Va después del paso 1 para que el HUD ya soporte valores ausentes. Verificación: `pnpm lint` y `pnpm build` pasan sin tocar `lib/engines/asteroides/`.
3. **Comprobación final.** Jugar una partida completa de ASTEROIDES en el navegador: perder vidas, pasar de nivel, pausar, FIN, JUGAR DE NUEVO, y salir y volver a entrar. Verificación: se cumplen los criterios de aceptación.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores.
- [x] En `EngineStats`, `lives` y `level` son opcionales y `score` es obligatorio.
- [x] El HTML que envía el servidor para `/games/asteroides/play` no contiene las casillas "Vidas" ni "Nivel".
- [x] Al cargar `/games/asteroides/play`, el HUD muestra Jugador, Puntuación, Vidas (3 corazones) y Nivel (`01`).
- [x] Al perder una vida en ASTEROIDES, el HUD muestra un corazón menos.
- [x] Al perder la última vida, la casilla "Vidas" sigue visible con `—`.
- [x] Al pasar de nivel en ASTEROIDES, el HUD muestra el nivel nuevo.
- [x] JUGAR DE NUEVO deja el HUD en puntuación 0, 3 vidas y nivel `01`.
- [x] Salir de la partida y volver a entrar deja el HUD en puntuación 0, 3 vidas y nivel `01`.
- [x] La acción `stats` del reducer asigna `lives` y `level` sin conservar el valor anterior (revisión de código).
- [x] Las casillas "Vidas" y "Nivel" se condicionan con `!== undefined`, no por valor verdadero (revisión de código).
- [x] Sin motor, `initialState` devuelve 3 vidas y nivel 1, y la acción `tick` sigue subiendo el nivel (revisión de código).
- [x] `lib/engines/asteroides/`, `lib/engines/index.ts`, `components/game-canvas.tsx` y `app/arcade-theme.css` no tienen cambios (`git status`).

---

## Decisiones

- **Sí:** el motor decide qué casillas se ven según lo que envía. **No:** declararlas por juego en `ENGINES`: duplicaría lo que ya dice el motor y podría contradecirlo.
- **Sí:** con motor, "Vidas" y "Nivel" ocultas hasta el primer `onStats`. **No:** arrancar con 3 vidas y nivel 1: un juego sin vidas mostraría la casilla un instante.
- **Sí:** cada `onStats` es una foto completa. **No:** envíos parciales que conserven el último valor: una casilla mostrada no podría volver a ocultarse.
- **Sí:** no renderizar la casilla. **No:** mostrarla con `—`: ese símbolo ya significa 0 vidas.
- **Sí:** dejar igual la arena decorativa. **No:** eliminarla aquí: hoy ningún juego del catálogo la usa, pero quitarla es otro cambio.
- **Sí:** comprobar la ocultación con CAÍDA, un motor real sin vidas. **No:** un cambio temporal en ASTEROIDES. **No:** instalar un framework de tests en este spec.

---

## Riesgos

| Riesgo                                                                                     | Mitigación                                                                                                                             |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| La ocultación no se prueba en el navegador hasta CAÍDA, y un fallo aparecería allí         | Criterios de revisión de código sobre el reducer y las condiciones. El spec de CAÍDA debe incluir un criterio que compruebe el HUD.    |
| En ASTEROIDES las casillas aparecen después de la hidratación y el HUD da un pequeño salto | Aceptado. El motor llama a `onStats` al crearse, así que ocurre una vez al cargar. En pantallas estrechas el HUD puede ganar una fila. |
| Un motor futuro no llama a `onStats` al crearse y sus casillas tardan en aparecer          | Convención escrita en este spec: todo motor llama a `onStats` al crearse.                                                              |
| Un motor futuro olvida enviar `lives` y TypeScript ya no avisa                             | Aceptado: es el coste de que el campo sea opcional. El spec de cada juego indica qué casillas debe mostrar.                            |

---

## Qué **no** está en este spec

- CAÍDA u otros juegos nuevos.
- Casillas nuevas o configurables en el HUD.
- Eliminación de la arena decorativa.
- Actualización de la skill `add-game`.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
