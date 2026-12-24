# Portar un juego de `references/started-games/`

Los juegos de referencia son páginas HTML sueltas con `game.js` en JavaScript vanilla. Funcionan solos, pero no encajan en la plataforma tal cual. El spec debe decir qué se porta igual y qué cambia.

## Qué leer de la referencia

- `README.md` y `CLAUDE.md`: mecánica, controles, constantes.
- `game.js`: estado, loop, puntuación, fin de partida, vidas, niveles.
- `index.html` y `style.css`: tamaño del canvas, HUD y pantallas propias.
- `levels.js`, `assets/`: ver `assets.md`.
- `specs/`: decisiones ya tomadas en el juego original.

Apunta en el spec las constantes reales (tamaños, velocidades, puntos, tiempos) con sus valores. El port las mantiene salvo que el usuario decida otra cosa.

## Qué se mantiene

- Mecánica, controles y constantes del juego.
- Fórmula de puntuación, para que `max_score` tenga sentido.

## Qué cambia siempre

- **De JS a TypeScript estricto**, repartido en `engine.ts`, `entities.ts` y `constants.ts` (ver `engine-contract.md`).
- **Sin globales de `window`**: todo el estado dentro del closure del motor.
- **Fuera el HUD del canvas**: puntuación, vidas, nivel y cualquier `drawHUD`. Los muestra la plataforma con `onStats`.
- **Fuera las pantallas propias**: "GAME OVER", "PRESS SPACE TO START", menús. La plataforma tiene su modal y el juego empieza al montar.
- **Fuera el reinicio por teclado**: solo JUGAR DE NUEVO reinicia.
- **Pausa de plataforma**: si el original pausa con otra tecla, pasa a `P` y `Escape`.
- **Canvas 800×600** escalado por CSS, aunque el original use otro tamaño o lo redimensione con la ventana.
- **Paleta neón** de la plataforma en lugar de los colores originales.
- **Sin `localStorage`** para récords: el récord sale de Supabase.
- **Sonido fuera**, salvo que el usuario lo pida y exista soporte en la plataforma.

## Qué preguntar al usuario

- Mecánicas del original que no encajan o que prefiere dejar fuera.
- Si mantiene un sistema de vidas, niveles o power-ups que el original tiene a medias.
- Controles que chocan con `P` o `Escape`.
- Nombre propio si la referencia usa un nombre comercial.

## Criterios de aceptación típicos de un port

- Controles iguales al original (salvo los cambios decididos).
- Puntuación igual a la del original para las mismas acciones.
- El canvas no dibuja HUD ni texto de fin de partida.
- `references/<carpeta>/` no tiene cambios (`git status`).
