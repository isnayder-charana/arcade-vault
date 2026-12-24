---
name: add-game
description: Escribe el spec de un juego nuevo de Arcade Vault (jugable, con leaderboard en Supabase e integrado en el catálogo), a partir de una carpeta de references/started-games/ o de una descripción desde cero. Solo escribe el spec; la implementación va con /spec-impl.
disable-model-invocation: true
argument-hint: "<carpeta de references/started-games/ o descripción del juego>"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*)
---

# /add-game — Spec de un juego nuevo

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera del spec, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No hay juegos de referencia"`

Contrato de motor actual:
!`cat lib/engines/types.ts 2>/dev/null || echo "No existe lib/engines/types.ts"`

---

Este skill produce **un solo archivo**: `specs/NN-juego-<id>.md`. Describe cómo portar o crear un juego, montarlo en la plataforma y guardar sus puntuaciones en el leaderboard real.

**No escribes código, no creas migraciones, no tocas `lib/`, `app/`, `components/`, `supabase/` ni `references/`.** Tu trabajo termina cuando el spec está guardado.

Responde en el idioma del usuario. Los specs del proyecto están en español.

## Archivos de apoyo

Están en la carpeta de este skill (`.claude/skills/add-game/`), no en la carpeta `references/` del repo. Léelos cuando los necesites, no todos de golpe:

- `references/engine-contract.md`: contrato `CreateEngine`, ciclo de vida, input, pausa y cómo se monta el motor.
- `references/porting-checklist.md`: qué cambia al portar un `game.js` de referencia.
- `references/assets.md`: sprites, sonidos y niveles externos.
- `references/from-scratch.md`: preguntas cuando no hay referencia.
- `references/integration.md`: pasos fijos de integración (portada, registro, migración, verificación).
- `templates/spec.md`: plantilla del spec.

## Fase 1 — Contexto

1. Lee `CLAUDE.md` y los specs `05-juego-asteroides.md`, `06-leaderboard-y-tabla-de-juegos.md` y `07-eliminar-datos-de-prueba.md`. Son el modelo del spec que vas a escribir.
2. Lee los dos specs más recientes para copiar convenciones: idioma, palabra del estado ("Borrador", "Aprobado", "Implementado") y títulos de sección.
3. Mira qué juegos hay ya en el catálogo: `supabase/migrations/` (último `insert into public.games` y `delete` posteriores) y `lib/engines/index.ts`. El juego nuevo no puede repetir `id`, `cover` ni `position`.
4. Decide el modo según `$ARGUMENTS`:
   - **Con referencia:** coincide con una carpeta de `references/started-games/` (nombre completo, número o slug). Lee su `README.md`, `CLAUDE.md`, `game.js`, `index.html`, `style.css`, `levels.js`, `assets/` y `specs/` si existen. Sigue `references/porting-checklist.md`.
   - **Desde cero:** cualquier otra descripción. Sigue `references/from-scratch.md`.
   - **Vacío:** pide una descripción de una frase o el nombre de una carpeta de referencia.

## Fase 2 — Preguntas

Pregunta en bloques de 3 a 5, con `AskUserQuestion`, recomendación primero. No asumas nada que el usuario no haya confirmado.

Siempre cierra estos datos:

- `id` (slug kebab-case), `title` (mayúsculas), `cat` (`ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`), `color` (`cyan`, `magenta`, `yellow` o `green`), textos `short` y `long`.
- Posición en el catálogo (`position`). Por defecto, la siguiente libre.
- Controles. `P` y `Escape` siempre pausan y no se pueden usar para otra cosa.
- Cómo se puntúa, cuándo termina la partida y si el juego tiene vidas y niveles.
- `max_score`: tope de validación de `saveScoreAction`. Propón un valor razonable a partir de la puntuación por acción.
- Qué mecánicas del original entran y cuáles quedan fuera (sonido, multijugador, táctil...).
- Assets y niveles externos, si los hay (ver `references/assets.md`).

**Nombre y arte originales.** El título, la portada y los textos son propios de Arcade Vault, en la línea de ASTEROIDES. No uses nombres de marca ni copies arte o personajes de juegos comerciales. Si la referencia usa un nombre comercial, propón uno propio.

Para cuando puedas responder sin suponer: qué archivos aparecen o cambian, cuál es el primer y el último paso, y cómo se verifica que está terminado.

## Fase 3 — Dependencias de plataforma

Compara lo que necesita el juego con el contrato actual (contexto de la sesión):

- Si el juego **no tiene vidas o no tiene niveles** y `EngineStats` todavía exige `lives` y `level`, el spec depende del spec de **motor genérico** (`lives` y `level` opcionales, HUD que oculta lo que no llega).
- Si el juego necesita algo más que el contrato no da (assets que cargar antes de empezar, más estadísticas en el HUD, ratón o táctil), también es un cambio de plataforma.

Si falta un spec de plataforma:

1. Búscalo en `specs/`. Si existe, ponlo en "Depende de".
2. Si no existe, **no lo escribas aquí**. Avisa al usuario de que hace falta, propón escribirlo antes con `/spec`, y pregunta si quiere seguir. Si sigue, escribe en "Depende de" el texto `spec de motor genérico (pendiente)` y añade el riesgo correspondiente.

Nunca metas cambios de plataforma (contrato, HUD, `GameCanvas`) dentro del spec de un juego.

## Fase 4 — Escribir y guardar

### Antes de escribir: leer el skill `/spec`

El spec de un juego es un spec más del método spec-driven del proyecto. Antes de crear el archivo, lee el skill `/spec` como referencia:

- `~/.claude/skills/spec/SKILL.md`: método, Fase 3 (cómo escribir cada sección y errores comunes) y Fase 4 (cómo guardar, config y confirmación).
- `~/.claude/skills/spec/template.md`: estructura genérica del spec.

Si no están ahí, búscalos en `~/.agents/skills/spec/`. Si no existen en ninguna de las dos rutas, avisa al usuario y sigue solo con este skill.

Cómo se combinan:

- Sigue las reglas de escritura de la Fase 3 de `/spec`: objetivo de una frase, "fuera de alcance" explícito, pasos que dejan el sistema funcionando, criterios booleanos y verificables, sección de decisiones obligatoria, nada en el plan que no esté en el alcance, nada inventado que el usuario no confirmó.
- Sigue la Fase 4 de `/spec` para guardar, incluido crear `specs/.spec-config.yml` si no existe (nunca sobrescribirlo).
- `templates/spec.md` de este skill es la versión para juegos de `template.md`. Si `template.md` tiene una sección que la plantilla de juegos no tiene, añádela.
- Si `/spec` y este skill se contradicen, manda este skill: nombre `NN-juego-<id>`, plantilla de juegos, pasos de `references/integration.md` y reglas fijas.
- No repitas las preguntas de la Fase 2 de `/spec`: ya se hicieron en la Fase 2 de este skill.

### Escribir y guardar

1. Copia `templates/spec.md` y rellena cada sección con datos reales. Borra los comentarios `<!-- -->` y cualquier sección que no aplique, diciendo por qué.
2. El plan de implementación sigue el orden de `references/integration.md`. Cada paso deja el sistema funcionando y tiene su verificación.
3. Número: el más alto de `specs/` más uno, con dos dígitos. Nombre: `specs/NN-juego-<id>.md`.
4. Fecha: la del contexto de la sesión.
5. Estado: el equivalente a "Borrador" que usen los specs del repo. Nunca "Aprobado".
6. Comprueba que cada spec de "Depende de" existe, salvo el marcado como pendiente.
7. Guarda el archivo sin pedir permiso. Si ya existe, pregunta antes.
8. Si `specs/.spec-config.yml` no existe, créalo con el contenido por defecto de la Fase 4 de `/spec`.

Confirma al usuario:

- Ruta del spec.
- Que está en Borrador y que lo cambie a Aprobado tras revisarlo.
- Dependencias pendientes, si las hay.
- Si creaste `specs/.spec-config.yml`, que existe y qué hacen `AutoCreateBranch` y `AutoCommitSteps`.
- Siguiente paso: `/spec-impl NN-juego-<id>`.

Para ahí.

## Reglas fijas

Todo spec que escribas debe respetar estas reglas, heredadas de SPEC 05, 06 y 07:

- Solo juegos reales: `playable = true` y `max_score` no nulo. Sin datos de prueba en `scores` ni puntuaciones de ejemplo.
- El catálogo solo cambia con una migración nueva. Nunca se editan migraciones ya aplicadas.
- El motor se registra en `ENGINES` (`lib/engines/index.ts`). Nada de `if (game.id === ...)` en `GamePlayer` ni en otro componente.
- La Server Action `saveScoreAction` no importa motores. La validación usa `playable` y `max_score` de la tabla `games`.
- HUD y modal "FIN DEL JUEGO" son de la plataforma. El canvas no dibuja puntuación, vidas, nivel ni "GAME OVER".
- `references/` es solo lectura.
- La portada se diseña con `/frontend-design`.
- Código Next-específico: el spec manda revisar `node_modules/next/dist/docs/` antes.
