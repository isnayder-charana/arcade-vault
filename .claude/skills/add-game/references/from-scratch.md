# Juego desde cero (sin referencia)

Sin `game.js` de referencia, el spec tiene que definir la mecánica entera. Pregunta en bloques de 3 a 5 hasta poder escribir las constantes con valores reales.

## Bloque 1 — Idea

1. Descripción en una frase. Si no cabe, el juego es demasiado grande: propón una versión mínima.
2. Género (`ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`).
3. Qué controla el jugador (nave, paleta, pieza, personaje).
4. Nombre propio en mayúsculas, sin marcas comerciales.

## Bloque 2 — Controles y ritmo

1. Teclas. `P` y `Escape` están reservadas para la pausa.
2. Movimiento continuo o por casillas.
3. Bordes: el mundo da la vuelta, rebota o mata.
4. Cómo sube la dificultad: velocidad, cantidad de enemigos, niveles.

## Bloque 3 — Puntuación y fin

1. Qué da puntos y cuántos.
2. Vidas: sí o no, cuántas, qué pasa al perder una (reaparición, invencibilidad).
3. Niveles: sí o no, qué los cambia.
4. Cuándo termina la partida.
5. Puntuación esperable de una partida muy buena, para fijar `max_score`.

## Bloque 4 — Alcance

1. Power-ups o mecánicas extra: cuáles entran en este spec y cuáles se dejan para otro.
2. Sonido, táctil, multijugador: por defecto fuera.
3. Aspecto: formas vectoriales neón con la paleta de la plataforma. Qué color lleva cada entidad.

## Al escribir el spec

- Sección de constantes con valores concretos, igual que SPEC 05.
- Criterios de aceptación de la mecánica comprobables jugando ("al destruir X se suman N puntos").
- Decisiones: cada mecánica descartada con su motivo.
