# SPEC 02 — Página de inicio

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-12
> **Objetivo:** Portar la landing de `references/templates/home-about/home.jsx` a `/` y mover la Biblioteca y las pantallas de juego bajo `/games`.

---

## Por qué existe este spec

SPEC 01 dejó la Biblioteca en `/`. El nuevo template `references/templates/home-about/` añade una landing de marketing (Inicio) y una página Acerca de. Este spec solo cubre Inicio. Para que Inicio ocupe `/`, la Biblioteca pasa a `/games`. Por coherencia, el detalle y el reproductor también pasan bajo `/games`.

Referencias usadas (en esta carpeta los nombres de archivo **sí** coinciden con su contenido):

| Archivo                        | Uso en este spec                                  |
| ------------------------------ | ------------------------------------------------- |
| `home.jsx`                     | Estructura, textos y SVG de la landing.           |
| `nav.jsx`                      | Enlace "Inicio" en la navbar y en el panel móvil. |
| `styles.css`                   | Bloques `HOME PAGE`, `ACTIVITY` y `PRICING`.      |
| `about.jsx`                    | No se usa.                                        |
| `arcade-vault-standalone.html` | Solo consulta visual del resultado esperado.      |

---

## Alcance

**Dentro:**

- Página **Inicio** en `/` con todas las secciones del template, en este orden:
  - Hero: siluetas pixel flotantes (8 SVG), eyebrow "▸ INSERTA UNA MONEDA\_", título en 3 líneas, subtítulo, CTAs "▶ EXPLORAR JUEGOS" y "✦ CREAR CUENTA", indicador "DESLIZA ▼".
  - `// 01` "¿POR QUÉ ARCADE VAULT?": 4 tarjetas con icono pixel (GAMEPAD, FREE, TROPHY, ROCKET).
  - `// 02` "JUEGOS DISPONIBLES AHORA": rail de 6 mini tarjetas (`GAMES.slice(0, 6)`) y botón "VER TODOS LOS JUEGOS →".
  - Banda de 3 stats.
  - `// 03` "ACTIVIDAD EN VIVO": "▸ ÚLTIMAS PUNTUACIONES" (7 filas) y "▸ TOP JUGADORES · HOY" (5 filas con barra) con enlace "VER SALÓN →".
  - `// 04` "PRECIOS": tarjeta "JUGADOR VAULT" $0 con 6 ventajas, botón "EMPEZAR GRATIS →", sello "FREE PLAY" y 3 preguntas FAQ.
  - CTA final "¿LISTO PARA JUGAR?" con botón "INSERTAR MONEDA →".
- Animación de aparición al hacer scroll (`.reveal` → `.reveal.in`) con `IntersectionObserver`.
- Con `prefers-reduced-motion: reduce`, las secciones `.reveal` se muestran visibles y sin transición.
- Textos ajustados al catálogo real: la tarjeta "JUEGOS CLÁSICOS" cita títulos propios del vault y la stat de juegos usa `GAMES.length`.
- Mover rutas:
  - Biblioteca: `/` → `/games`.
  - Detalle: `/juegos/[id]` → `/games/[id]`.
  - Reproductor: `/juegos/[id]/jugar` → `/games/[id]/play`.
- Redirección permanente de las URLs viejas en `next.config.ts`.
- Navbar y panel móvil: enlaces "Inicio · Biblioteca · Salón de la Fama".
- Acceso: `/login?modo=registro` abre la pestaña "CREAR CUENTA".
- Actualizar todos los enlaces internos a las nuevas rutas.
- Estilos de la landing añadidos al final de `app/arcade-theme.css`.

**Fuera de alcance (para specs futuros):**

- Página **Acerca de** (`about.jsx`) y su enlace "Acerca de" en la navbar.
- Bloques CSS `ABOUT PAGE`, `GAMEPAD` y `Theme variants` de `styles.css`.
- Datos reales en "ACTIVIDAD EN VIVO". El ticker y el top son mock estático.
- Mostrar en el ticker las puntuaciones guardadas en la sesión.
- Sistema de créditos funcional, autenticación real, persistencia.
- Sincronizar el resto de `styles.css` con `app/arcade-theme.css` (las reglas compartidas no se tocan).
- Tests automatizados.

---

## Modelo de datos

```ts
// lib/home.ts
import type { GameColor } from "@/lib/games";

export type FeatureIconKind = "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";

export interface Feature {
  icon: FeatureIconKind;
  title: string; // "JUEGOS CLÁSICOS"
  desc: string;
  color: GameColor; // clase de la tarjeta: "cyan"
}

export interface HomeStat {
  value: string; // "8" (desde GAMES.length), "MILES", "GLOBAL"
  unit: string; // "JUEGOS"
  sub: string; // "Y CONTANDO"
}

export interface RecentScore {
  player: string; // "NEONFOX"
  gameId: string; // Game.id: "caida"
  score: number;
  ago: string; // "hace 2 min"
  color: GameColor; // color del nombre: clase neon-<color>
}

export interface TopPlayer {
  rank: number;
  player: string;
  score: number;
}

export interface FaqItem {
  q: string;
  a: string;
}

export const FEATURES: Feature[]; // 4 entradas
export const HOME_STATS: HomeStat[]; // 3 entradas
export const RECENT_SCORES: RecentScore[]; // 7 filas del template
export const TOP_PLAYERS: TopPlayer[]; // 5 filas del template
export const PRICING_PERKS: string[]; // 6 ventajas
export const FAQ: FaqItem[]; // 3 preguntas
```

Convenciones:

- El nombre del juego en el ticker se obtiene con `getGame(gameId)?.title`. Ids del template: `caida`, `gloton`, `invasores`, `rocas`, `bloque-buster`, `serpentina`, `ranaria`.
- Textos ajustados:
  - Descripción de "JUEGOS CLÁSICOS": "Bloque Buster, Caída, Serpentina y muchos más. Los mejores arcades de todos los tiempos en un solo lugar."
  - Primera stat: `value: String(GAMES.length)`, `unit: "JUEGOS"`, `sub: "Y CONTANDO"`.
  - El resto de textos se copian literales del template.
- Números formateados con `toLocaleString("es-ES")`, igual que SPEC 01.
- Ancho de la barra del top: `100 - índice * 16` %, igual que el template.
- Query param de acceso: `modo=registro` → pestaña `"up"`. Cualquier otro valor o ausencia → `"in"`.

---

## Plan de implementación

Antes de escribir código Next-específico, leer en `node_modules/next/dist/docs/` lo relativo a `redirects` en `next.config.ts`, `searchParams` como Promise en páginas y el uso de `Suspense` con `cacheComponents`.

1. **Mover rutas de juego.** Renombrar `app/juegos/[id]/` a `app/games/[id]/` y `app/juegos/[id]/jugar/` a `app/games/[id]/play/`. Actualizar los tipos `PageProps<"/games/[id]">` y `PageProps<"/games/[id]/play">`. Actualizar enlaces en `app/games/[id]/page.tsx` (JUGAR → `/games/[id]/play`), `components/game-card.tsx` y `components/game-player.tsx` (SALIR → `/games/[id]`). Verificación: `pnpm build` pasa; `/games/caida` y `/games/caida/play` cargan.
2. **Mover la Biblioteca.** Crear `app/games/page.tsx` con `<Library />` y metadata "Biblioteca · Arcade Vault". Dejar `app/page.tsx` temporalmente con un placeholder mínimo. Cambiar a `/games`: VOLVER (detalle), VOLVER AL VAULT (reproductor), VOLVER A LA BIBLIOTECA (Salón) y los dos `router.push("/")` de `components/auth-form.tsx`. Verificación: `/games` muestra las 8 tarjetas; todos los botones de volver llevan a `/games`.
3. **Redirecciones.** Añadir `redirects()` en `next.config.ts`: `/juegos/:id` → `/games/:id` y `/juegos/:id/jugar` → `/games/:id/play`, ambas con `permanent: true`. Verificación: abrir `/juegos/caida/jugar` termina en `/games/caida/play`.
4. **Navbar.** En `components/nav.tsx`: añadir sección `"inicio"` activa solo en `/`. "Biblioteca" activa en `/games` y `/games/*`. Enlace "Inicio" (`/`) antes de "Biblioteca" (`/games`) en barra y panel móvil. El logo enlaza a `/`. Verificación: el enlace activo cambia correctamente en `/`, `/games`, `/games/caida` y `/salon-de-la-fama`.
5. **Acceso con pestaña inicial.** `app/login/page.tsx` lee `searchParams` (Promise) dentro de un componente envuelto en `<Suspense>` y pasa `initialTab: "in" | "up"` a `AuthForm`. `AuthForm` usa `initialTab` como valor inicial del estado `tab`. Verificación: `/login?modo=registro` muestra el campo de correo; `/login` no.
6. **Estilos.** Copiar al final de `app/arcade-theme.css` los bloques `HOME PAGE` (incluye `.reveal`), `ACTIVITY (leaderboard + ticker)` y `PRICING` de `references/templates/home-about/styles.css`. Añadir la regla `@media (prefers-reduced-motion: reduce)` que deja `.reveal` con `opacity: 1`, `transform: none` y `transition: none`. Verificar que `.btn.xl` y `.pulse` existen en el tema; si faltan, copiarlos también. Verificación: `pnpm build` pasa sin errores de CSS.
7. **Datos de la landing.** Crear `lib/home.ts` según el modelo de datos. Verificación: `pnpm lint` pasa.
8. **Componentes visuales.** Crear:
   - `components/home-silhouettes.tsx`: las 8 siluetas SVG del template (`aria-hidden`).
   - `components/feature-icon.tsx`: los 4 iconos pixel por `FeatureIconKind`.
   - `components/mini-card.tsx`: tarjeta como `<Link href="/games/[id]">` con `.mini-cover` y `.mini-meta`.
   - `components/reveal-observer.tsx` (`"use client"`): monta un `IntersectionObserver` (threshold `0.12`) que añade `in` a cada `.reveal` y deja de observarlo. Si `prefers-reduced-motion` está activo, añade `in` a todos sin observar. Desconecta al desmontar. Renderiza `null`.
     Verificación: `pnpm lint` pasa.
9. **Página de inicio.** Reemplazar `app/page.tsx` por un Server Component que monta las 7 secciones con los componentes del paso 8, los datos de `lib/home.ts` y `<RevealObserver />`. Metadata "Inicio · Arcade Vault". Los `style={{...}}` del template para `transitionDelay`, `animationDelay` y el ancho de `.tp-fill` se mantienen inline (valores dinámicos); el resto pasa a clases de Tailwind. Destinos:
   - "EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS", "INSERTAR MONEDA" → `/games`.
   - "CREAR CUENTA", "EMPEZAR GRATIS" → `/login?modo=registro`.
   - "VER SALÓN" → `/salon-de-la-fama`.
     Verificación manual: `/` muestra todas las secciones; las secciones aparecen al hacer scroll.
10. **Limpieza.** Confirmar que no queda ningún enlace a `/juegos` ni ningún "volver" a `/` fuera de la navbar y la landing (`grep`). Pasar `pnpm lint` y `pnpm build` sin errores ni warnings de hidratación.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores.
- [x] La consola del navegador no muestra errores ni warnings de hidratación en `/`, `/games`, `/games/<id>`, `/games/<id>/play` y `/login`.
- [x] `/` muestra el hero con "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA" y 8 siluetas decorativas.
- [x] `/` muestra 4 tarjetas en "¿POR QUÉ ARCADE VAULT?".
- [x] La tarjeta "JUEGOS CLÁSICOS" no menciona Arkanoid, Tetris ni Snake.
- [x] La primera stat muestra "8" y "JUEGOS".
- [x] "JUEGOS DISPONIBLES AHORA" muestra exactamente 6 mini tarjetas.
- [x] Clic en una mini tarjeta navega a `/games/<id>` del juego correcto.
- [x] "ÚLTIMAS PUNTUACIONES" muestra 7 filas con el título del juego en cada una.
- [x] "TOP JUGADORES · HOY" muestra 5 filas con barras de ancho decreciente.
- [x] "VER SALÓN →" navega a `/salon-de-la-fama`.
- [x] "PRECIOS" muestra la tarjeta $0, 6 ventajas y 3 preguntas FAQ.
- [x] "EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS" e "INSERTAR MONEDA" navegan a `/games`.
- [x] "CREAR CUENTA" y "EMPEZAR GRATIS" navegan a `/login?modo=registro` y la pestaña "CREAR CUENTA" está activa.
- [x] `/login` sin parámetros abre la pestaña "INICIAR SESIÓN".
- [x] Las secciones con `.reveal` empiezan ocultas y aparecen al entrar en pantalla.
- [x] Con `prefers-reduced-motion: reduce` emulado, todas las secciones son visibles sin hacer scroll.
- [x] `/games` muestra la Biblioteca con 8 tarjetas, buscador y chips.
- [x] `/games/<id>` muestra el detalle; JUGAR navega a `/games/<id>/play`.
- [x] `/games/no-existe` y `/games/no-existe/play` responden con la página 404.
- [x] `/juegos/caida` redirige a `/games/caida`.
- [x] `/juegos/caida/jugar` redirige a `/games/caida/play`.
- [x] VOLVER (detalle), VOLVER AL VAULT (reproductor) y VOLVER A LA BIBLIOTECA (Salón) navegan a `/games`.
- [x] SALIR en el reproductor navega a `/games/<id>`.
- [x] Iniciar sesión o "JUGAR COMO INVITADO" navega a `/games`.
- [x] La navbar y el panel móvil muestran "Inicio", "Biblioteca" y "Salón de la Fama", y no muestran "Acerca de".
- [x] El enlace activo es "Inicio" en `/`; "Biblioteca" en `/games`, `/games/<id>` y `/games/<id>/play`; "Salón de la Fama" en `/salon-de-la-fama`.
- [x] Clic en el logo navega a `/`.
- [x] No existe ninguna ruta ni componente de la página Acerca de.

---

## Decisiones

- **Sí:** Inicio en `/` y Biblioteca en `/games`. La landing es lo primero que ve el visitante, como en el template.
- **No:** Inicio en `/inicio`. Deja la landing fuera de la entrada principal.
- **Sí:** mover también detalle y reproductor a `/games/[id]` y `/games/[id]/play`. URLs coherentes bajo un mismo prefijo.
- **Sí:** redirección permanente de `/juegos/...` en `next.config.ts`. Ningún enlace viejo acaba en 404.
- **Sí:** navbar con "Inicio", sin "Acerca de". Acerca de va en su propio spec.
- **No:** enlace "Acerca de" deshabilitado. Deja un hueco visible sin destino.
- **Sí:** `/login?modo=registro` preselecciona "CREAR CUENTA". Coherente con el texto de los CTAs.
- **Sí:** leer `searchParams` en el Server Component y pasar `initialTab` al formulario. `AuthForm` no depende de `useSearchParams` y recibe la pestaña como prop simple.
- **Sí:** login e invitado navegan a `/games`. Quien entra quiere jugar.
- **Sí:** todos los "volver" van a `/games`. Conservan su significado de volver a la lista.
- **Sí:** ajustar textos al catálogo real. No prometer juegos de terceros ni un número de juegos que no existe.
- **No:** copiar literal "Arkanoid, Tetris, Snake" y "12+". No cuadra con los 8 juegos propios.
- **Sí:** mock estático tipado en `lib/home.ts` para la actividad. Determinista, sin riesgo de hidratación.
- **No:** derivar la actividad de `seededScores` ni de la sesión. Más lógica para datos que siguen siendo falsos.
- **Sí:** CSS al final de `app/arcade-theme.css`. Un solo tema, como en SPEC 01.
- **No:** `app/home.css` aparte. Un archivo más sin beneficio claro.
- **Sí:** respetar `prefers-reduced-motion`. Accesible y evita contenido invisible.
- **Sí:** `app/page.tsx` como Server Component con un único componente cliente pequeño (`RevealObserver`). Minimiza JavaScript en cliente.
- **Sí:** las 7 secciones del template, incluida Precios + FAQ.

---

## Riesgos

| Riesgo                                                                             | Mitigación                                                                                            |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Acceso a `searchParams` bloquea el prerender con `cacheComponents`                 | Leerlo dentro de un componente envuelto en `<Suspense>`. Revisar warnings de `pnpm build`.            |
| Secciones `.reveal` invisibles si el JavaScript falla o el observer no se monta    | Regla de `prefers-reduced-motion` en CSS y verificación manual del scroll.                            |
| Enlaces olvidados a `/juegos` o a `/` como biblioteca                              | Paso 10 con `grep` de `/juegos` y de `href="/"`. Las redirecciones cubren lo que se escape.           |
| Tipos `PageProps` desactualizados tras mover carpetas                              | Ejecutar `pnpm dev` o `pnpm build` para regenerar `.next/types` tras el paso 1.                       |
| Reglas de `styles.css` que dependen de clases que no existen en `arcade-theme.css` | Comprobar `.btn.xl`, `.pulse`, `.kicker` y `@keyframes float` en el paso 6; copiar solo lo que falte. |

---

## Qué **no** está en este spec

- Página Acerca de y su enlace en la navbar.
- Estilos `ABOUT PAGE`, `GAMEPAD` y `Theme variants`.
- Actividad en vivo con datos reales o de la sesión.
- Créditos funcionales, autenticación real, persistencia.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
