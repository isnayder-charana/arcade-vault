# SPEC NN — Juego <TÍTULO>

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06, SPEC 07<!-- , spec de motor genérico si aplica -->
> **Fecha:** <AAAA-MM-DD del contexto de la sesión>
> **Objetivo:** Añadir <TÍTULO> como juego jugable del catálogo en `/games/<id>/play`, <portando `references/started-games/<carpeta>/` | creado desde cero>, con sus puntuaciones en el leaderboard real.

---

## Por qué existe este spec

<!-- De dónde viene el juego (referencia o idea), qué tiene hoy y qué le falta para encajar en la plataforma. -->

---

## Alcance

**Dentro:**

- Motor en `lib/engines/<id>/`: <mecánicas que entran>.
- Registro `"<id>"` en `ENGINES` (`lib/engines/index.ts`).
- Portada `cover-<id>` en `app/arcade-theme.css`, diseñada con `/frontend-design`.
- Migración `add_game_<id>`: fila en `games` con `playable = true` y `max_score = <N>`.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- HUD de la plataforma con <puntuación, vidas, nivel> vía `onStats`.
- Fin de partida en el modal "FIN DEL JUEGO", con guardado real vía `saveScoreAction`.
- Pausa con botón, `P`, `Escape` y al ocultar la pestaña. FIN y JUGAR DE NUEVO.
- Paleta neón de la plataforma en el canvas. Canvas lógico 800×600 escalado por CSS.

<!-- - Assets en `public/games/<id>/` y niveles en `lib/engines/<id>/levels.ts`, si aplica. -->

**Fuera de alcance (para specs futuros):**

- Cambios en el contrato de motor, el HUD o `GameCanvas`.
- Cambios en otros juegos del catálogo.
- Puntuaciones de ejemplo en `scores`.
- Sonido, controles táctiles y soporte móvil más allá del escalado.
- <mecánicas del original que se dejan fuera>.
- Modificar `references/`: es solo lectura.
- Tests automatizados.

---

## Modelo de datos

### Fila del catálogo

```sql
-- supabase/migrations/<timestamp>_add_game_<id>.sql
insert into public.games (id, title, short, long, cat, cover, color, position, playable, max_score) values
  ('<id>', '<TÍTULO>', '<short>', '<long>', '<CAT>', 'cover-<id>', '<color>', <position>, true, <max_score>);
```

Los textos `short` y `long` son una propuesta: se revisan al aprobar el spec.

### Motor

```
lib/engines/<id>/
  engine.ts      // create<Id>Engine: estado, loop, input, colisiones
  entities.ts    // <entidades>
  constants.ts   // W, H, <constantes>, PALETTE, GLOW
```

Convenciones:

- Constantes de juego: <lista con valores reales>.
- Controles: <teclas>. Además `P` y `Escape` alternan la pausa.
- Puntuación: <qué da puntos y cuántos>. Fin de partida: <condición>.
- Vidas: <N o "sin vidas">. Niveles: <regla o "sin niveles">.
- `PALETTE`: <entidad → token neón>.
- Sin globales, sin HUD ni texto de fin de partida en el canvas, sin reinicio por teclado.
- `onStats` solo cuando cambia algún valor. `onGameOver` una sola vez.
- Las teclas del juego llevan `preventDefault()` salvo con el foco en `input`, `textarea` o `button`.
- Pausa automática con `visibilitychange`. Al volver no se reanuda sola.

---

## Plan de implementación

Antes de escribir código Next-específico, revisar en `node_modules/next/dist/docs/` <guías concretas>.

1. **Motor.** <...> Verificación: `pnpm lint` y `pnpm build` pasan.
2. **Portada.** <...> Verificación: <...>
3. **Catálogo.** `pnpm db:new add_game_<id>`, revisar, `pnpm db:push`, `pnpm db:types`. Verificación: <...>
4. **Registro.** <...> Verificación: <...>
5. **Leaderboard.** Verificación: una partida guardada aparece en el Salón de la Fama, la home y la ficha.
6. **Verificación final.** Verificación: se cumplen los criterios de aceptación.

---

## Criterios de aceptación

- [ ] `pnpm lint` termina sin errores.
- [ ] `pnpm build` termina sin errores y genera `/games/<id>` y `/games/<id>/play`.
- [ ] La migración `add_game_<id>` está versionada en `supabase/migrations/` y registrada en el remoto.
- [ ] Ninguna migración anterior tiene cambios (`git status`).
- [ ] `games` tiene la fila `<id>` con `playable = true` y `max_score = <N>`.
- [ ] `/games` muestra <TÍTULO> en la posición <N> con la portada `cover-<id>`.
- [ ] <criterios de mecánica comprobables jugando>.
- [ ] El HUD muestra los valores reales de la partida.
- [ ] El canvas no dibuja HUD propio ni texto de fin de partida.
- [ ] Al terminar la partida se abre "FIN DEL JUEGO" con la puntuación final.
- [ ] GUARDAR PUNTUACIÓN guarda la fila con `game_id = '<id>'`, y aparece en el Salón de la Fama, los récords recientes y la ficha sin reiniciar el servidor.
- [ ] Una puntuación mayor que `max_score` devuelve `PUNTUACIÓN NO VÁLIDA`.
- [ ] JUGAR DE NUEVO reinicia desde cero.
- [ ] El botón PAUSA y las teclas `P` y `Escape` congelan y reanudan la partida.
- [ ] Cambiar de pestaña pausa la partida, y al volver sigue en pausa.
- [ ] El botón FIN abre el modal con la puntuación actual.
- [ ] Escribir las iniciales en el modal no afecta al juego.
- [ ] Las teclas del juego no hacen scroll de la página.
- [ ] Tras pulsar SALIR, el loop se detiene y no quedan listeners del juego (DevTools).
- [ ] El canvas se ve en 4:3 sin deformarse.
- [ ] Los demás juegos del catálogo siguen igual.
- [ ] `references/` no tiene cambios (`git status`).

---

## Decisiones

- **Sí:** <decisión>. **No:** <alternativa descartada>: <motivo>.

---

## Riesgos

| Riesgo                                              | Mitigación                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| `db push` aplica directo al remoto compartido       | Revisar la migración antes de aplicar. Solo inserta una fila.         |
| La caché de `"use cache"` no muestra el juego nuevo | Reiniciar el servidor de desarrollo. En producción va con despliegue. |
| <riesgo del juego>                                  | <mitigación>                                                          |

---

## Qué **no** está en este spec

- <lista corta>

Cada uno de ellos, si llega, va en su propio spec.
