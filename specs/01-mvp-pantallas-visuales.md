# SPEC 01 — MVP visual de Arcade Vault

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-10
> **Objetivo:** Portar a Next.js App Router todas las pantallas del prototipo de `references/templates/` (Biblioteca, Detalle, Reproductor, Acceso y Salón de la Fama) como interfaz navegable con datos mock y sesión en memoria, sin implementar ningún juego.

---

## Por qué existe este spec

El prototipo de `references/templates/` es una SPA con React UMD + Babel en el navegador y un router por hash. Este spec lo convierte en la base real de la app Next.js 16 para que los specs siguientes (juegos, auth real, puntuaciones persistentes) tengan dónde enchufarse.

Los estilos ya están portados en `app/arcade-theme.css` (PR #1, `01-styles`) y los tokens están expuestos a Tailwind en `app/globals.css`. Este spec solo añade estructura, rutas y componentes.

**Aviso sobre las referencias:** los nombres de archivo de `references/templates/` están desplazados respecto a su contenido. El mapeo real es:

| Archivo             | Contenido real               |
| ------------------- | ---------------------------- |
| `Arcade Vault.html` | `biblioteca.jsx`             |
| `app.jsx`           | `Arcade Vault.html`          |
| `auth.jsx`          | `nav.jsx`                    |
| `biblioteca.jsx`    | `data.jsx`                   |
| `data.jsx`          | `styles.css` (tema completo) |
| `detalle.jsx`       | `auth.jsx`                   |
| `nav.jsx`           | `app.jsx`                    |
| `salon.jsx`         | `reproductor.jsx`            |
| `styles.css`        | `salon.jsx`                  |

El código JSX de la pantalla **Detalle no existe** en las referencias. Solo existe su CSS (`.av-detail`, `.detail-cover`, `.detail-info`, `.detail-tags`, `.stat-strip`, `.detail-actions`, `.leaderboard`, `.lb-row`). Se reconstruye a partir de esas clases.

---

## Alcance

**Dentro:**

- Navbar (`Nav`) con logo, enlaces Biblioteca / Salón de la Fama, contador de créditos estático `CRÉDITOS · 03`, botón de sesión y menú móvil (hamburguesa + panel lateral + backdrop).
- Footer `© 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0`.
- Pantalla **Biblioteca** en `/`: hero con título parpadeante, buscador por nombre, chips de categoría, grid de tarjetas con efecto tilt 3D al mover el ratón, estado vacío "NO HAY RESULTADOS".
- Pantalla **Detalle** en `/juegos/[id]`: reconstruida desde el CSS existente (ver diseño en el plan, paso 6).
- Pantalla **Reproductor** en `/juegos/[id]/jugar`: shell visual idéntico al template. HUD (jugador, puntuación, vidas, nivel), botones PAUSA/REANUDAR, FIN y SALIR, pantalla CRT con arena decorativa animada, overlay de pausa, modal "FIN DEL JUEGO" con guardar puntuación, jugar de nuevo y volver al vault. La puntuación sube sola por intervalo (simulación del template).
- Pantalla **Acceso** en `/login`: pestañas Iniciar sesión / Crear cuenta, campos usuario, correo (solo en crear cuenta) y contraseña, botón "JUGAR COMO INVITADO", botones sociales Google/GitHub sin acción.
- Pantalla **Salón de la Fama** en `/salon-de-la-fama`: pestañas por juego, podio top 3, tabla de 12 filas con animación escalonada, fila "TU MEJOR MARCA" si hay sesión, botón volver a la biblioteca.
- Sesión mock en memoria (`SessionProvider`): login falso, logout, guardado de puntuaciones. Sobrevive a la navegación cliente; se pierde al recargar.
- Datos mock tipados en TypeScript (`GAMES`, `CATS`, `PLAYERS`, `seededScores`).
- Página 404 para `id` de juego inexistente.

**Fuera de alcance (para specs futuros):**

- Cualquier juego real o lógica de juego. La arena del reproductor es decorativa.
- Autenticación real (backend, OAuth Google/GitHub, validación de credenciales).
- Persistencia entre recargas (localStorage, base de datos, API).
- Ranking real basado en puntuaciones guardadas; el Salón usa datos generados.
- Sistema de créditos funcional.
- Tests automatizados (unitarios o E2E).
- Migración de `arcade-theme.css` a utilidades Tailwind.

---

## Modelo de datos

```ts
// lib/games.ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string; // slug usado en la URL: "bloque-buster"
  title: string; // "BLOQUE BUSTER"
  short: string; // descripción de tarjeta
  long: string; // descripción de detalle
  cat: GameCategory;
  cover: string; // clase CSS de portada: "cover-bricks"
  color: GameColor; // color del botón JUGAR
  best: number; // mejor puntuación mostrada
  plays: string; // "12.4K"
}

export const GAMES: Game[]; // los 8 juegos del template, mismos valores
export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;
export function getGame(id: string): Game | undefined;
```

```ts
// lib/scores.ts
export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/2026"
}

export const PLAYERS: string[]; // los 18 nombres del template
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo PRNG del template, determinista
```

```ts
// components/session-provider.tsx (contexto cliente)
export interface SessionUser {
  name: string;
} // máx. 10 caracteres, mayúsculas

export interface SavedScore {
  game: string; // Game.id
  score: number;
  name: string;
  at: number; // Date.now()
}

interface SessionContextValue {
  user: SessionUser | null;
  scores: SavedScore[];
  login(user: SessionUser | null): void;
  signOut(): void;
  saveScore(entry: Omit<SavedScore, "at">): void;
}
export function useSession(): SessionContextValue;
```

Convenciones:

- Números formateados con `toLocaleString("es-ES")`.
- `seededScores` debe ser determinista: misma semilla, mismas filas en servidor y cliente (evita errores de hidratación).
- Semilla del Salón: `game.id.length * 23 + 7`, igual que el template.

---

## Plan de implementación

Antes de escribir código Next-específico, leer en `node_modules/next/dist/docs/` lo relativo a rutas dinámicas (`params` como Promise), `generateStaticParams`, `notFound`, `Link` y `cacheComponents`.

1. **Datos mock.** Crear `lib/games.ts` y `lib/scores.ts` según el modelo de datos, copiando los valores del template. Verificación: `pnpm lint` y `pnpm build` pasan.
2. **Sesión.** Crear `components/session-provider.tsx` (`"use client"`) con el contexto y `useSession`. Envolver `{children}` en `app/layout.tsx` con el provider. Verificación: build pasa; la app sigue arrancando.
3. **Navbar y footer.** Crear `components/nav.tsx` (cliente: estado del menú móvil, `usePathname` para el enlace activo, `useSession` para el botón de sesión) y `components/footer.tsx`. Montarlos en `app/layout.tsx` alrededor de `<main className="av-main">`. Enlaces con `next/link`. "Biblioteca" queda activo en `/`, `/juegos/[id]` y `/juegos/[id]/jugar`. Clic en "NOMBRE ▾" llama `signOut()`. Verificación manual: navbar visible, menú móvil abre y cierra bajo 900px.
4. **Biblioteca.** Reemplazar `app/page.tsx` por la Biblioteca. Componentes `components/game-card.tsx` (cliente: tilt con `useRef`) y `components/library.tsx` (cliente: búsqueda y filtro). La tarjeta y el botón JUGAR navegan a `/juegos/[id]`. Verificación manual: buscar "rocas" deja 1 tarjeta; chip PUZZLE deja 1 tarjeta; búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
5. **Acceso.** Crear `app/login/page.tsx` con `components/auth-form.tsx` (cliente). Enviar el formulario llama `login({ name: (usuario || "PLAYER1").toUpperCase().slice(0, 10) })` y navega a `/`. "JUGAR COMO INVITADO" llama `login(null)` y navega a `/`. Botones Google/GitHub sin acción. Verificación manual: tras entrar como "kai", la navbar muestra "KAI ▾".
6. **Detalle.** Crear `app/juegos/[id]/page.tsx` (Server Component) con `generateStaticParams` sobre `GAMES` y `notFound()` si el id no existe. Diseño con las clases existentes:
   - Columna izquierda: `.detail-cover` con `.cover-bg` + clase de portada del juego.
   - Columna derecha `.detail-info`: título `h2`, `.detail-tags` (categoría, "1 JUGADOR" o "VERSUS"), párrafo `long`, `.stat-strip` con 3 stats (MEJOR PUNTUACIÓN = `best`, PARTIDAS = `plays`, CATEGORÍA = `cat`), `.detail-actions` con botón JUGAR (color del juego, enlaza a `/juegos/[id]/jugar`) y botón ghost VOLVER (enlaza a `/`).
   - `.leaderboard` con `h3` "TOP 5" y 5 `.lb-row` desde `seededScores(id.length * 23 + 7, 5)`, con clases `top1`/`top2`/`top3`.
     Verificación manual: `/juegos/caida` muestra CAÍDA; `/juegos/no-existe` muestra 404.
7. **Reproductor.** Crear `app/juegos/[id]/jugar/page.tsx` (servidor: resuelve el juego o `notFound()`) que renderiza `components/game-player.tsx` (cliente) portando `reproductor.jsx`. Nombre inicial = `user.name` o "INVITADO". "GUARDAR PUNTUACIÓN" llama `saveScore({ game, score, name })` y muestra "▸ PUNTUACIÓN GUARDADA\_". SALIR enlaza a `/juegos/[id]`; VOLVER AL VAULT a `/`. El intervalo se limpia al pausar, al terminar y al desmontar. Verificación manual: la puntuación sube; PAUSA la congela y muestra overlay; FIN abre el modal.
8. **Salón de la Fama.** Crear `app/salon-de-la-fama/page.tsx` con `components/hall-of-fame.tsx` (cliente: pestaña activa y sesión). Portar `salon.jsx`. Fila "TU MEJOR MARCA": si el usuario tiene puntuaciones guardadas para ese juego, mostrar la mayor; si no, usar el valor ficticio del template. VOLVER A LA BIBLIOTECA enlaza a `/`. Verificación manual: cambiar de pestaña cambia podio y tabla; la fila propia solo aparece con sesión.
9. **Limpieza.** Eliminar los assets del scaffold que ya no se usan (`public/next.svg`, `public/vercel.svg`, y demás SVG por defecto si no se referencian). Pasar `pnpm lint` y `pnpm build` sin errores ni warnings de hidratación.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores.
- [x] La consola del navegador no muestra errores ni warnings de hidratación en ninguna ruta.
- [x] `/` muestra el hero "ARCADE VAULT" y 8 tarjetas de juego.
- [x] Escribir "rocas" en el buscador deja exactamente 1 tarjeta (ROCAS).
- [x] Pulsar el chip "SHOOTER" deja exactamente 2 tarjetas (INVASORES, ROCAS).
- [x] Una búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
- [x] Mover el ratón sobre una tarjeta la inclina; al salir vuelve a su posición.
- [x] Clic en una tarjeta navega a `/juegos/<id>` del juego correcto.
- [x] `/juegos/<id>` muestra portada, título, tags, descripción larga, 3 stats, botones JUGAR y VOLVER, y un top 5.
- [x] `/juegos/no-existe` y `/juegos/no-existe/jugar` responden con la página 404.
- [x] JUGAR en el detalle navega a `/juegos/<id>/jugar`.
- [x] En el reproductor la puntuación aumenta sola; PAUSA la detiene y muestra "EN PAUSA"; REANUDAR la reanuda.
- [x] FIN abre el modal "FIN DEL JUEGO" con la puntuación final.
- [x] GUARDAR PUNTUACIÓN reemplaza el formulario por "▸ PUNTUACIÓN GUARDADA\_".
- [x] JUGAR DE NUEVO reinicia puntuación a 0, vidas a 3 y nivel a 01.
- [x] Iniciar sesión como "kai" en `/login` redirige a `/` y la navbar muestra "KAI ▾".
- [x] La pestaña "CREAR CUENTA" muestra el campo de correo; "INICIAR SESIÓN" lo oculta.
- [x] "JUGAR COMO INVITADO" redirige a `/` y la navbar muestra "Iniciar Sesión".
- [x] Clic en "KAI ▾" cierra la sesión y la navbar vuelve a mostrar "Iniciar Sesión".
- [x] Con sesión iniciada, el nombre del reproductor arranca con el nombre del usuario.
- [x] La sesión se mantiene al navegar entre pantallas y se pierde al recargar la página.
- [x] `/salon-de-la-fama` muestra una pestaña por cada uno de los 8 juegos, podio de 3 y tabla de 12 filas.
- [x] Cambiar de pestaña en el Salón cambia los nombres del podio y la tabla.
- [x] Sin sesión, el Salón no muestra la fila "TU MEJOR MARCA"; con sesión, sí.
- [x] Tras guardar una puntuación con sesión, el Salón muestra esa puntuación en "TU MEJOR MARCA" del juego correspondiente.
- [x] El enlace activo de la navbar es "Biblioteca" en `/`, `/juegos/<id>` y `/juegos/<id>/jugar`, y "Salón de la Fama" en `/salon-de-la-fama`.
- [x] Bajo 900px de ancho, los enlaces de la navbar se ocultan, aparece la hamburguesa y el panel lateral abre y cierra (también al pulsar el backdrop).
- [x] Ninguna pantalla contiene lógica de juego real.

---

## Decisiones

- **Sí:** rutas reales del App Router (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon-de-la-fama`). URLs compartibles y aprovecha Next.
- **No:** replicar el router por hash del template. Pierde prefetch, 404 y renderizado en servidor.
- **Sí:** reconstruir la pantalla Detalle desde su CSS existente. El JSX no está en las referencias.
- **Sí:** incluir el Reproductor como shell visual con puntuación simulada. Deja listo el contenedor donde irán los juegos.
- **Sí:** sesión y puntuaciones solo en memoria (contexto React en el layout). Simplicidad; la persistencia va en otro spec.
- **No:** localStorage (`av_user`, `av_scores`) como en el template. Descartado por decisión explícita.
- **Sí:** reusar las clases de `app/arcade-theme.css`. Fidelidad 1:1 con menor riesgo. Tailwind solo para sustituir los `style={{...}}` inline del template y ajustes nuevos.
- **No:** migrar todo el tema a utilidades Tailwind. Las portadas y animaciones CSS no encajan bien en utilidades.
- **Sí:** `components/` y `lib/` en la raíz, importados con `@/*`.
- **Sí:** clic en "NOMBRE ▾" cierra sesión directamente, igual que el template.
- **No:** menú desplegable de cuenta. Elemento nuevo fuera del template.
- **Sí:** "TU MEJOR MARCA" usa la mayor puntuación guardada en memoria si existe; si no, el valor ficticio del template. Da uso visible a `saveScore` sin construir un ranking real.
- **Sí:** contador de créditos estático "03" y botones sociales sin acción. Son decorativos en el template.
- **Sí:** verificación por `pnpm lint`, `pnpm build` y checklist manual. Sin tests automatizados en este MVP.

---

## Riesgos

| Riesgo                                                                                      | Mitigación                                                                                                                   |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Errores de hidratación por valores aleatorios o dependientes del cliente                    | `seededScores` es determinista. La puntuación aleatoria del reproductor solo se genera dentro de `useEffect`.                |
| APIs de Next 16 distintas a versiones anteriores (`params` como Promise, `cacheComponents`) | Leer `node_modules/next/dist/docs/` antes de los pasos 6 y 7.                                                                |
| Componentes cliente que leen sesión bloquean el prerender con `cacheComponents`             | El estado de sesión vive en un provider cliente sin acceso a datos dinámicos del servidor. Revisar warnings de `pnpm build`. |
| Referencias con nombres de archivo desplazados                                              | Usar la tabla de mapeo de este spec al portar cada pantalla.                                                                 |
| Intervalo del reproductor sigue corriendo tras salir de la ruta                             | Limpiar el intervalo en el cleanup del `useEffect`.                                                                          |

---

## Qué **no** está en este spec

- Juegos reales o cualquier lógica de juego.
- Autenticación real u OAuth.
- Persistencia entre recargas.
- Ranking real del Salón de la Fama.
- Créditos funcionales.
- Tests automatizados.
- Migración del tema a Tailwind.

Cada uno de ellos, si llega, va en su propio spec.
