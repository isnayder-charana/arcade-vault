# SPEC 11 — Juego SERPIENTE

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Fecha:** 2026-12-26
> **Objetivo:** Añadir SERPIENTE como juego jugable del catálogo en `/games/serpiente/play`, creado desde cero, con sus puntuaciones en el leaderboard real.

---

## Por qué existe este spec

SERPIENTE es el primer juego del vault sin un `game.js` de referencia. La mecánica completa se define aquí.

La única referencia es `references/source-assets/snake/`, con una hoja de frutas (`fruits.png`) y su mapa de recortes (`sprites.js`). Según la cabecera de `sprites.js`, la hoja procede de un juego comercial. Por eso no se copia: sirve solo como inspiración para elegir los tipos de fruta, que se redibujan con formas neón propias.

El mapa `sprites.js` tampoco se porta. Sus nombres no corresponden a la imagen: por ejemplo, el recorte `banana` contiene la manzana y el recorte `orange` contiene el plátano.

---

## Alcance

**Dentro:**

- Motor en `lib/engines/serpiente/`: tablero de 20×15, serpiente que avanza por casillas, crecimiento, 6 tipos de fruta, fruta bonus temporal, niveles con velocidad creciente y muerte al chocar con el borde o con el propio cuerpo.
- Registro `serpiente` en `ENGINES` (`lib/engines/index.ts`).
- Portada `cover-serpiente` en `app/arcade-theme.css`, diseñada con `/frontend-design`.
- Migración `add_game_serpiente`: fila en `games` con `playable = true` y `max_score = 200000`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- HUD de la plataforma con puntuación y nivel vía `onStats`, sin la casilla "Vidas".
- Fin de partida en el modal "FIN DEL JUEGO", con guardado real vía `saveScoreAction`.
- Pausa con botón, `P`, `Escape` y al ocultar la pestaña. FIN y JUGAR DE NUEVO.
- Formas neón en el canvas. Canvas lógico 800×600 escalado por CSS.

**Fuera de alcance (para specs futuros):**

- Cambios en el contrato de motor, el HUD, `GamePlayer` o `GameCanvas`.
- Cambios en ASTEROIDES, CAÍDA y REBOTE.
- Puntuaciones de ejemplo en `scores`.
- Copiar `fruits.png` o portar `sprites.js`.
- Vidas, obstáculos interiores y bordes que comunican con el lado opuesto.
- Power-ups y multijugador.
- Pantalla de victoria propia al llenar el tablero.
- Sonido, controles táctiles y soporte móvil más allá del escalado.
- Modificar `references/`: es solo lectura.
- Tests automatizados.

---

## Modelo de datos

No hay tablas ni columnas nuevas. Se añade una fila a `games`.

### Fila del catálogo

```sql
-- supabase/migrations/<timestamp>_add_game_serpiente.sql
-- SPEC 11: añade SERPIENTE al catálogo como juego jugable.
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('serpiente', 'SERPIENTE', 'Come, crece y no te muerdas la cola.', 'Una serpiente de neón, un tablero cerrado y fruta por todas partes. Cada bocado te hace más larga y cada cinco, más rápida. Un solo choque termina la partida.', 'ARCADE', 'cover-serpiente', 'green', 4, true, 200000);
```

### Motor

```
lib/engines/serpiente/
  engine.ts      // createSerpienteEngine: estado, loop, input, dibujo
  entities.ts    // Snake, Fruit y Bonus: avance, giro, crecimiento, colisión, casillas libres
  constants.ts   // W, H, tablero, velocidad, puntos, FRUITS, PALETTE, GLOW
```

No hay assets que cargar ni archivo de niveles: el motor empieza al montarse.

### Constantes

| Constante          | Valor                      | Nota                                              |
| ------------------ | -------------------------- | ------------------------------------------------- |
| `W`, `H`           | `800`, `600`               | Plataforma                                        |
| `COLS`, `ROWS`     | `20`, `15`                 | 300 casillas. El tablero llena el canvas          |
| `CELL`             | `40` px                    | —                                                 |
| `START_LENGTH`     | `3` casillas               | Propuesta                                         |
| `START_HEAD`       | columna `9`, fila `7`      | Propuesta. Índices desde 0, cuerpo a la izquierda |
| `BASE_SPEED`       | `6` casillas/s             | Nivel 1                                           |
| `SPEED_STEP`       | `0.5` casillas/s por nivel | —                                                 |
| `MAX_SPEED`        | `16` casillas/s            | Se alcanza en el nivel 21, tras 100 frutas        |
| `FRUITS_PER_LEVEL` | `5`                        | Solo cuentan las frutas normales                  |
| `FRUIT_POINTS`     | `10` × nivel               | —                                                 |
| `BONUS_POINTS`     | `50` × nivel               | Nivel del momento en que aparece                  |
| `BONUS_EVERY`      | `5` frutas normales        | —                                                 |
| `BONUS_TTL`        | `5` s                      | —                                                 |
| `MAX_QUEUED_TURNS` | `2`                        | Propuesta                                         |
| `MAX_DT`           | `0.05` s                   | Plataforma                                        |

Las filas marcadas como propuesta se revisan al aprobar el spec.

### Colores y frutas

| Elemento           | Dibujo                                   | Valor     |
| ------------------ | ---------------------------------------- | --------- |
| Serpiente          | Cabeza con ojos, cuerpo de segmentos     | `#00ff88` |
| Borde del tablero  | Línea neón en el límite del canvas       | `#2e7bff` |
| Manzana            | Círculo con muesca y hoja                | `#ff006e` |
| Cereza             | Dos círculos con rabillos                | `#ff006e` |
| Plátano            | Media luna                               | `#f5ff00` |
| Uva                | Racimo de círculos                       | `#a64dff` |
| Naranja            | Círculo con gajos                        | `#ff8a00` |
| Arándano           | Círculo con corona                       | `#2e7bff` |
| Fruta bonus (piña) | Óvalo con rejilla y penacho              | `#f5ff00` |
| Anillo del bonus   | Arco que se vacía con el tiempo restante | `#00f5ff` |

Los tipos de fruta, el dibujo y el reparto de colores son una propuesta: se revisan al aprobar el spec. Naranja, violeta y azul tienen los mismos valores que en CAÍDA y REBOTE, y viven en la `PALETTE` del motor. No se añaden tokens a los estilos globales.

### Convenciones

- **Controles:** `↑` `↓` `←` `→` y `W` `S` `A` `D` giran la serpiente. `P` y `Escape` alternan la pausa. Todas ignoran `e.repeat`.
- **Atajos del navegador:** el motor ignora `W`, `A`, `S` y `D` si `Ctrl`, `Alt` o `Meta` están pulsadas.
- **Arranque:** la serpiente está quieta y mira a la derecha. Arranca con la primera dirección válida. `←` y `A` no la arrancan, porque son la media vuelta.
- **Aviso de arranque:** hasta ese momento, el canvas muestra `PULSA UNA DIRECCIÓN`. Es información de juego, no HUD. El texto es una propuesta: se revisa al aprobar el spec.
- **Avance:** las reglas funcionan de casilla en casilla. Un acumulador de tiempo marca cada paso, y la velocidad es `min(16, 6 + 0.5 × (nivel − 1))`. El primer paso ocurre al arrancar, sin espera.
- **Dibujo del avance:** la cabeza y la cola se deslizan entre la casilla anterior y la actual durante cada paso. Es solo visual: la cabeza llega al centro de su casilla justo cuando toca el paso siguiente. La fruta comida se sigue dibujando hasta que la cabeza la cubre.
- **Giros:** se guardan hasta 2 giros en cola y cada paso consume uno. Un giro se descarta si repite o invierte la última dirección en cola. Con la cola vacía, se compara con la dirección actual. Así, dos teclas rápidas no producen una media vuelta.
- **Choque:** la partida termina si la casilla siguiente está fuera del tablero u ocupada por el cuerpo. La cabeza no llega a entrar en esa casilla.
- **Casilla de la cola:** entrar en la casilla que la cola deja libre en ese mismo paso no es un choque.
- **Fruta normal:** siempre hay una. Aparece en una casilla libre al azar, con un tipo al azar entre los 6. El tipo es decorativo. Al comerla, la serpiente crece 1 casilla en ese paso.
- **Puntuación de la fruta:** `10 × nivel`, con el nivel anterior a comerla.
- **Nivel:** `floor(frutas normales / 5) + 1`. El número de frutas es estado interno del motor.
- **Fruta bonus:** aparece al comer la 5.ª, la 10.ª, la 15.ª fruta normal, etc., en otra casilla libre. Dura 5 segundos de juego. Vale `50 × nivel`, con el nivel ya actualizado al aparecer. No hace crecer a la serpiente ni cuenta para el nivel.
- **Un bonus como máximo:** si toca uno nuevo y el anterior sigue en el tablero, el nuevo lo sustituye.
- **Tablero casi lleno:** la fruta normal tiene prioridad. Si la única casilla libre es la del bonus, el bonus desaparece y la fruta ocupa su sitio. Si no queda casilla para el bonus, no aparece.
- **Tablero lleno:** cuando la serpiente ocupa las 300 casillas, la partida termina igual que con un choque.
- **Máximo teórico:** 297 frutas normales suman 89.700 puntos y 59 bonus suman 91.450. El total es 181.150.
- **HUD:** `onStats({ score, level })`, sin `lives`. Se llama al crear el motor y después solo cuando cambia algún valor.
- **Orden al terminar:** el motor envía la puntuación final con `onStats` antes de llamar a `onGameOver`. `GamePlayer` muestra y guarda la puntuación del último `onStats`.
- **`onGameOver`:** una sola vez. `end()` no lo dispara.
- **Canvas:** no dibuja puntuación, nivel, panel de pausa ni texto de fin de partida.
- **Teclado:** las flechas llevan `preventDefault()`, también en las repeticiones ignoradas. `W`, `A`, `S` y `D` también lo llevan cuando el motor las procesa. El motor ignora el teclado con el foco en `input`, `textarea` o `button`.
- **Pausa:** congela la serpiente y el tiempo del bonus. `pause()` y `resume()` vacían la cola de giros. Con la partida en pausa, las teclas de dirección no hacen nada.
- **Pausa automática:** con `visibilitychange`. Al volver no se reanuda sola.
- **Estado:** todo dentro del closure de `createSerpienteEngine`, sin globales. No hay reinicio por teclado.

---

## Plan de implementación

Antes de escribir código Next-específico, revisar en `node_modules/next/dist/docs/` lo relativo a Client Components, `"use cache"` y `generateStaticParams` con `cacheComponents`.

1. **Constantes y reglas.** Crear `lib/engines/serpiente/constants.ts` y `entities.ts` con el tablero, el avance, los giros, el crecimiento, las colisiones y la elección de casillas libres. Verificación: `pnpm lint` y `pnpm build` pasan.
2. **Motor.** Crear `lib/engines/serpiente/engine.ts` con el loop, el input, el arranque, la puntuación, los niveles, el bonus, la pausa y el dibujo, según `lib/engines/types.ts`. Todavía no se registra. Verificación: `pnpm lint` y `pnpm build` pasan.
3. **Portada.** Crear `.cover-serpiente` en el bloque "Cover art generators" de `app/arcade-theme.css`, junto a `.cover-rebote`. Se diseña con `/frontend-design`: CSS puro, línea vectorial neón con verde dominante, serpiente y fruta, sin imágenes externas. Verificación: la clase existe y las otras tres portadas se ven igual.
4. **Catálogo.** `pnpm db:new add_game_serpiente` con el SQL del modelo de datos. Revisar el archivo antes de aplicar. Después, `pnpm db:push` y `pnpm db:types`. Verificación: `select * from games where id = 'serpiente'` devuelve la fila con `playable = true`. `/games` muestra SERPIENTE con su portada, y `/games/serpiente/play` muestra la arena decorativa.
5. **Registro.** Añadir `serpiente: createSerpienteEngine` a `ENGINES`. Verificación: en `/games/serpiente/play` se juega con teclado, el HUD muestra puntuación y nivel, y al chocar se abre el modal.
6. **Leaderboard.** No hay código nuevo. Jugar una partida real y guardarla con el nombre del jugador. Verificación: la puntuación aparece en el Salón de la Fama, en los récords recientes de la home y en la ficha, sin reiniciar el servidor.
7. **Ajustes finales.** Comprobar pausa, FIN, JUGAR DE NUEVO, SALIR, foco del teclado y escalado, y corregir lo que falle dentro de `lib/engines/serpiente/`. Verificación: `pnpm lint` y `pnpm build` pasan, y se cumplen los criterios de aceptación.

Los pasos 4 y 5 van en el mismo despliegue. Entre ambos, SERPIENTE tendría `playable = true` con la arena decorativa y se podrían guardar puntuaciones simuladas.

---

## Criterios de aceptación

**Plataforma y catálogo**

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores y genera `/games/serpiente` y `/games/serpiente/play`.
- [x] La migración `add_game_serpiente` está versionada en `supabase/migrations/` y registrada en el remoto.
- [x] Ninguna migración anterior tiene cambios (`git status`).
- [x] `games` tiene la fila `serpiente` con `playable = true` y `max_score = 200000`.
- [x] `/games` muestra SERPIENTE en la posición 4 con la portada `cover-serpiente`, y el filtro ARCADE la muestra.

**Mecánica**

- [x] Al empezar, la serpiente mide 3 casillas, está quieta y se ve `PULSA UNA DIRECCIÓN`.
- [x] `↑`, `↓`, `→`, `W`, `S` o `D` arrancan la partida y el aviso desaparece. `←` y `A` no la arrancan.
- [x] Las flechas y `WASD` giran la serpiente.
- [x] Pulsar la dirección contraria a la marcha no cambia nada.
- [x] Con la serpiente hacia la derecha, pulsar `↑` y `←` muy seguidas la hace subir una casilla y después ir a la izquierda, sin morir.
- [x] Comer una fruta normal alarga la serpiente 1 casilla y hace aparecer otra fruta en una casilla libre.
- [x] Una fruta normal suma 10 puntos en el nivel 1 y 20 en el nivel 2.
- [x] Al comer la quinta fruta normal, el HUD pasa al nivel `02` y aparece la fruta bonus.
- [x] La primera fruta bonus suma 100 puntos, no alarga la serpiente y no cambia el nivel.
- [x] La fruta bonus desaparece a los 5 segundos si no se come, y su anillo se vacía durante ese tiempo.
- [x] La velocidad es de 6 casillas por segundo en el nivel 1 y no pasa de 16 (revisión de código).
- [x] La serpiente se desliza entre casillas, sin saltos, también en los giros.
- [x] Chocar con cualquiera de los cuatro bordes termina la partida.
- [x] Chocar con el propio cuerpo termina la partida.
- [x] Entrar en la casilla que la cola deja libre no termina la partida (revisión de código).
- [x] Llenar las 300 casillas termina la partida sin errores (revisión de código).
- [x] En el tablero aparecen los 6 tipos de fruta, dibujados con formas vectoriales.

**HUD y fin de partida**

- [x] Al empezar, el HUD muestra puntuación `0` y nivel `01`, sin la casilla "Vidas".
- [x] El HUD muestra la puntuación y el nivel reales de la partida.
- [x] El canvas no dibuja puntuación, nivel, panel de pausa ni texto de fin de partida.
- [x] Al chocar se abre "FIN DEL JUEGO", con la misma puntuación que el HUD.
- [x] GUARDAR PUNTUACIÓN guarda la fila con `game_id = 'serpiente'`, y aparece en el Salón de la Fama, los récords recientes y la ficha sin reiniciar el servidor.
- [x] Llamar a `saveScoreAction` con `gameId: "serpiente"` y `score: 200001` devuelve `PUNTUACIÓN NO VÁLIDA` y no inserta nada.
- [x] JUGAR DE NUEVO reinicia con la serpiente de 3 casillas quieta, puntuación `0` y nivel `01`.

**Pausa, teclado y ciclo de vida**

- [x] El botón PAUSA y las teclas `P` y `Escape` congelan y reanudan la partida.
- [x] La pausa congela también el tiempo de la fruta bonus.
- [x] Pulsar una dirección con la partida en pausa no gira la serpiente al reanudar.
- [x] Cambiar de pestaña pausa la partida, y al volver sigue en pausa.
- [x] El botón FIN abre el modal con la puntuación actual.
- [x] Escribir las iniciales en el modal, incluidas `W`, `A`, `S`, `D` y `P`, no afecta al juego.
- [x] Las flechas no hacen scroll de la página durante la partida.
- [x] Tras pulsar SALIR, el loop se detiene y no quedan listeners del juego (DevTools).
- [x] El canvas se ve en 4:3 sin deformarse al cambiar el ancho de la ventana.

**Sin efectos en el resto**

- [x] ASTEROIDES, CAÍDA y REBOTE se juegan igual que antes.
- [x] `lib/engines/types.ts`, `lib/engines/asteroides/`, `lib/engines/caida/`, `lib/engines/rebote/`, `components/game-player.tsx` y `components/game-canvas.tsx` no tienen cambios (`git status`).
- [x] La implementación no modifica ningún archivo de `references/`.
- [x] El repositorio no contiene ninguna copia de `fruits.png` fuera de `references/`.

---

## Decisiones

- **Sí:** título SERPIENTE e id `serpiente`. **No:** VÍBORA ni SNAKE. SERPIENTE se reconoce al instante y está en español, como el resto del catálogo.
- **Sí:** redibujar las frutas con formas neón. **No:** copiar `fruits.png`: es arte de un juego comercial y no encaja con la plataforma.
- **No:** portar `sprites.js`: sin la hoja no tiene uso, y sus nombres no corresponden a la imagen.
- **Sí:** color verde y categoría ARCADE. Verde es el único color de la plataforma que ningún juego usa.
- **Sí:** posición 4, la siguiente libre. **No:** mover los juegos existentes.
- **Sí:** el borde mata. **No:** salir por el lado opuesto: alarga las partidas y quita tensión.
- **Sí:** un solo choque termina la partida. **No:** 3 vidas: la regla clásica es más clara y el HUD ya admite juegos sin vidas.
- **Sí:** tablero de 20×15. **No:** 32×24: las frutas se verían pequeñas.
- **Sí:** nivel cada 5 frutas y +0,5 casillas/s por nivel. **No:** velocidad constante, porque el principio resulta lento. **No:** +1 por nivel, porque el tope llegaría en 50 frutas.
- **No:** niveles con obstáculos: exigen diseñar mapas y pueden ir en otro spec.
- **Sí:** `10 × nivel` por fruta y bonus de `50 × nivel`. **No:** un valor distinto por tipo de fruta: el tipo es solo decorativo.
- **Sí:** el bonus no hace crecer a la serpiente. **No:** que crezca 1 casilla: es un premio sin coste.
- **Sí:** el valor del bonus se fija al aparecer. Así el máximo teórico de puntos es exacto.
- **Sí:** esperar la primera tecla. **No:** arrancar al instante: no da tiempo a prepararse.
- **Sí:** flechas y `WASD`. **No:** solo flechas: `WASD` es habitual en juegos de cuatro direcciones.
- **Sí:** cola de 2 giros. **No:** guardar solo la última tecla: los giros rápidos en U se perderían.
- **Sí:** reglas por casillas con dibujo suavizado. **No:** saltos de casilla en casilla, la decisión inicial: al probar el juego faltaba fluidez. La posición visible va como máximo una casilla por detrás de la real.
- **Sí:** 6 casillas/s al inicio. **No:** 8, el valor inicial: al probar el juego resultaba rápido.
- **Sí:** llenar el tablero termina la partida en el modal de la plataforma. **No:** reiniciar la serpiente ni crear una pantalla de victoria.
- **Sí:** `max_score = 200000`, justo por encima del máximo teórico de 181.150. **No:** 1.000.000: aceptaría puntuaciones imposibles.
- **No:** sonido: la plataforma no ofrece un botón de silencio.

---

## Riesgos

| Riesgo                                                                                        | Mitigación                                                                                              |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `db push` aplica directo al remoto compartido                                                 | Revisar la migración antes de aplicar. Solo inserta una fila.                                           |
| La caché de `"use cache"` no muestra el juego nuevo                                           | Reiniciar el servidor de desarrollo. En producción, la migración va con despliegue.                     |
| Con la fila creada y el motor sin registrar, se pueden guardar puntuaciones simuladas         | Los pasos 4 y 5 van en el mismo despliegue. No guardar partidas entre ambos.                            |
| Dos teclas rápidas invierten la marcha y matan a la serpiente                                 | Cada giro se compara con el último de la cola. Hay un criterio de aceptación.                           |
| Buscar una casilla libre al azar no termina con el tablero casi lleno                         | Elegir al azar dentro de la lista de casillas libres. No repetir sorteos hasta acertar.                 |
| `shadowBlur` en una serpiente larga baja el rendimiento                                       | Dibujar el cuerpo como un solo trazo con brillo, no segmento a segmento.                                |
| La fruta verde o el borde se confunden con la serpiente                                       | Ninguna fruta es verde y el borde es azul.                                                              |
| Cambiar los puntos en el futuro puede superar `max_score`                                     | Una migración nueva ajusta `max_score` junto con el cambio de puntuación.                               |
| `references/source-assets/` está sin seguimiento en git y contiene arte de un juego comercial | Decidir si se sube al repositorio antes de hacer commit. La implementación no depende de esos archivos. |
| El modal muestra una puntuación atrasada, porque `GamePlayer` ignora el valor de `onGameOver` | El motor llama a `onStats` antes que a `onGameOver`. Hay un criterio de aceptación.                     |

---

## Qué **no** está en este spec

- Cambios de plataforma: contrato de motor, HUD, `GamePlayer` y `GameCanvas`.
- Copia de `fruits.png` o de `sprites.js`.
- Vidas, obstáculos y bordes que comunican con el lado opuesto.
- Power-ups y multijugador.
- Pantalla de victoria.
- Sonido y controles táctiles.
- Puntuaciones de ejemplo.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
