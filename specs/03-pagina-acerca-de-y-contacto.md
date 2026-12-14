# SPEC 03 — Página Acerca de y formulario de contacto

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-14
> **Objetivo:** Portar la página Acerca de de `references/templates/home-about/about.jsx` a `/about` y hacer que su formulario de contacto envíe un correo real al equipo mediante Resend.

---

## Por qué existe este spec

SPEC 02 dejó fuera la página Acerca de y su enlace en la navbar. En el template, el formulario de contacto solo simula el envío: muestra la terminal de éxito sin mandar nada. Este spec porta la página idéntica al template y conecta el formulario a Resend con una Server Action.

Referencias usadas:

| Archivo                        | Uso en este spec                                         |
| ------------------------------ | -------------------------------------------------------- |
| `about.jsx`                    | Estructura, textos, SVG de los iconos y lógica del form. |
| `nav.jsx`                      | Enlace "Acerca de" en la navbar y en el panel móvil.     |
| `styles.css`                   | Bloque `ABOUT PAGE` (líneas 1071–1150).                  |
| `home.jsx`                     | No se usa.                                               |
| `arcade-vault-standalone.html` | Solo consulta visual del resultado esperado.             |

---

## Alcance

**Dentro:**

- Página **Acerca de** en `/about`, idéntica al template, en este orden:
  - Hero: kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", párrafo de misión literal.
  - Fila de 3 highlights con icono pixel (HEART magenta, BROWSER cyan, PLANT green) y `transitionDelay` de `i * 80` ms.
  - Divisor decorativo `.about-divider` con 24 píxeles parpadeantes (`animationDelay` de `i * 80` ms), `aria-hidden`.
  - Sección contacto: kicker "▸ CONTACTO", título "CONTÁCTANOS", subtítulo, 3 tips con LED (verde, amarillo, magenta).
  - Formulario: NOMBRE (placeholder `px_kai`), CORREO ELECTRÓNICO (placeholder `jugador@vault.gg`), MENSAJE (textarea de 5 filas, placeholder "Cuéntanos qué tienes en mente…"), botón "▶ ENVIAR MENSAJE".
- Animación `.reveal` en divisor y sección contacto, reutilizando `components/reveal-observer.tsx` de SPEC 02.
- Validación en cliente igual al template: si algún campo está vacío tras `trim()`, el formulario hace `shake` 400 ms y no se envía.
- Envío real con una Server Action que valida con Zod y llama a Resend.
- Estado pendiente: botón deshabilitado con texto "▶ ENVIANDO…" y campos deshabilitados.
- Estado de éxito: terminal "VAULT-OS // TERMINAL" del template, literal, con el nombre en mayúsculas. "ENVIAR OTRO MENSAJE" vacía el formulario y vuelve a él.
- Estado de error: misma terminal con borde magenta y líneas `[ERR]`. Botón "REINTENTAR" vuelve al formulario con los datos conservados.
- Error de validación en servidor: vuelve al formulario con los datos conservados, hace `shake` y muestra la línea de error bajo el botón.
- Honeypot: campo oculto `website`. Si llega relleno, la acción responde éxito sin enviar correo.
- Correo al equipo en HTML simple más versión texto, con `replyTo` igual al correo del usuario.
- Variables de entorno `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL`, documentadas en `.env.example`.
- Enlace "Acerca de" (`/about`) en navbar y panel móvil, después de "Salón de la Fama", activo solo en `/about`.
- Estilos del bloque `ABOUT PAGE` añadidos al final de `app/arcade-theme.css`, más el estilo de la terminal de error.

**Fuera de alcance (para specs futuros):**

- Correo de confirmación al usuario que escribe.
- Rate limiting por IP o captcha.
- Guardar los mensajes en base de datos o panel de administración.
- Plantillas con React Email.
- Dominio verificado en Resend (se usa el sandbox `onboarding@resend.dev` por defecto).
- Bloques CSS `GAMEPAD` y `Theme variants` de `styles.css`.
- Tests automatizados.

---

## Modelo de datos

```ts
// lib/about.ts
import type { GameColor } from "@/lib/games";

export type HighlightIconKind = "HEART" | "BROWSER" | "PLANT";

export interface Highlight {
  icon: HighlightIconKind;
  text: string; // "HECHO CON ❤️ PARA JUGADORES"
  color: Extract<GameColor, "cyan" | "magenta" | "green">;
}

export const HIGHLIGHTS: Highlight[]; // 3 entradas, textos literales del template
```

```ts
// lib/contact.ts
import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(2000),
  website: z.string().max(0).optional(), // honeypot
});

export type ContactInput = z.infer<typeof contactSchema>;

export type ContactState =
  | { status: "idle" }
  | { status: "sent"; name: string }
  | { status: "invalid"; error: string }
  | { status: "error" };
```

```bash
# .env.example
RESEND_API_KEY=
CONTACT_TO_EMAIL=
CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"
```

Convenciones:

- `CONTACT_FROM_EMAIL` es opcional. Si falta, se usa `"Arcade Vault <onboarding@resend.dev>"`.
- Si falta `RESEND_API_KEY` o `CONTACT_TO_EMAIL`, la acción registra el error en consola del servidor y devuelve `{ status: "error" }`.
- Asunto del correo: `[Arcade Vault] Mensaje de <nombre>`.
- El HTML del correo escapa `& < > " '` en nombre, correo y mensaje. Los saltos de línea del mensaje pasan a `<br>`.
- Honeypot relleno → `{ status: "sent", name }` sin llamar a Resend.
- Mensaje de `invalid`: el primer error de Zod traducido a texto fijo en español ("CORREO NO VÁLIDO", "MENSAJE DEMASIADO LARGO", etc.).
- Límites: nombre 80, correo 254, mensaje 2000 caracteres. Los inputs llevan `maxLength` con los mismos valores.

---

## Plan de implementación

Antes de escribir código Next-específico, leer en `node_modules/next/dist/docs/` lo relativo a Server Actions (`"use server"`, `useActionState`) y variables de entorno, y su interacción con `cacheComponents`.

1. **Dependencias y entorno.** `pnpm add resend zod`. Crear `.env.example` con las 3 variables. Añadir `!.env.example` a `.gitignore` (hoy `.env*` lo ignora). Verificación: `git status` muestra `.env.example` y no muestra `.env.local`.
2. **Estilos.** Copiar al final de `app/arcade-theme.css` el bloque `ABOUT PAGE` de `references/templates/home-about/styles.css`. Comprobar que `.kicker`, `@keyframes blink` y `.btn.xl` existen; copiar solo lo que falte. Añadir `.terminal-error` (borde y sombra magenta, línea final en magenta) y `.form-error` (línea pixel magenta bajo el botón). Verificación: `pnpm build` pasa sin errores de CSS.
3. **Datos.** Crear `lib/about.ts` y `lib/contact.ts` según el modelo de datos. Verificación: `pnpm lint` pasa.
4. **Correo.** Crear `lib/contact-email.ts` con `buildContactEmail(input)` que devuelve `{ subject, html, text }` con escape de HTML. Verificación: `pnpm lint` pasa.
5. **Server Action.** Crear `app/about/actions.ts` (`"use server"`) con `sendContact(prev: ContactState, formData: FormData): Promise<ContactState>`. Orden: honeypot → `safeParse` → comprobar variables de entorno → `resend.emails.send({ from, to, replyTo, subject, html, text })`. Si Resend devuelve `error` o lanza, registrar en consola y devolver `{ status: "error" }`. Verificación: `pnpm build` pasa.
6. **Iconos.** Crear `components/highlight-icon.tsx` con los 3 SVG pixel del template por `HighlightIconKind` (`aria-hidden`). Verificación: `pnpm lint` pasa.
7. **Formulario.** Crear `components/contact-form.tsx` (`"use client"`):
   - Estado controlado `{ name, email, message }` como en el template.
   - `useActionState(sendContact, { status: "idle" })`.
   - Validación vacía en cliente con `shake` de 400 ms antes de llamar a la acción.
   - Honeypot `website` fuera de pantalla, `tabIndex={-1}`, `autoComplete="off"`, `aria-hidden`.
   - Vistas: formulario, terminal de éxito, terminal de error. El estado `invalid` hace `shake` y muestra `.form-error`.
   - "ENVIAR OTRO MENSAJE" vacía los campos. "REINTENTAR" los conserva.
     Verificación: `pnpm lint` pasa.
8. **Página.** Crear `app/about/page.tsx` como Server Component con hero, highlights, divisor, sección contacto con `<ContactForm />` y `<RevealObserver />`. Metadata "Acerca de · Arcade Vault". Los `style` de `transitionDelay` y `animationDelay` se mantienen inline. Verificación manual: `/about` coincide con `arcade-vault-standalone.html` en la vista Acerca de.
9. **Navbar.** En `components/nav.tsx`: añadir sección `"about"` activa en `/about` y el enlace "Acerca de" después de "Salón de la Fama" en barra y panel móvil. Verificación: el enlace activo cambia al navegar a `/about`.
10. **Prueba real.** Con `.env.local` configurado, enviar un mensaje desde `/about` y comprobar que llega a `CONTACT_TO_EMAIL`. Pasar `pnpm lint` y `pnpm build` sin errores ni warnings de hidratación.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores.
- [x] La consola del navegador no muestra errores ni warnings de hidratación en `/about`.
- [x] `/about` muestra "ACERCA DE ARCADE VAULT", el párrafo de misión y 3 highlights con icono.
- [x] `/about` muestra el divisor con 24 píxeles.
- [x] La sección contacto muestra "CONTÁCTANOS", 3 tips y el formulario con 3 campos.
- [x] El divisor y la sección contacto aparecen al hacer scroll.
- [x] Enviar con algún campo vacío hace `shake` y no llama a la Server Action.
- [x] Mientras se envía, el botón muestra "▶ ENVIANDO…" y está deshabilitado.
- [x] Un envío válido muestra la terminal con "MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, <NOMBRE>.".
- [x] El correo llega a `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Mensaje de <nombre>`, nombre, correo y mensaje.
- [x] Responder al correo recibido dirige la respuesta al correo del usuario.
- [x] Un mensaje con `<script>` llega escapado como texto en el correo.
- [x] "ENVIAR OTRO MENSAJE" muestra el formulario vacío.
- [x] Con `RESEND_API_KEY` vacía, el envío muestra la terminal de error y la consola del servidor registra el motivo.
- [x] "REINTENTAR" muestra el formulario con los datos escritos antes.
- [x] Un correo con formato inválido enviado al servidor (saltando `type="email"`) vuelve al formulario con `shake` y "CORREO NO VÁLIDO".
- [x] Un POST con `website` relleno muestra éxito y no envía correo.
- [x] La navbar y el panel móvil muestran "Inicio", "Biblioteca", "Salón de la Fama" y "Acerca de".
- [x] "Acerca de" está activo solo en `/about`.
- [x] `.env.example` está versionado y ninguna clave real aparece en el repositorio.

---

## Decisiones

- **Sí:** ruta `/about`. Sigue las rutas en inglés de SPEC 02 (`/games`, `/play`).
- **No:** `/acerca-de`. Mezcla convenciones con las rutas nuevas.
- **Sí:** Server Action con `useActionState`. Sin endpoint público y con estado pendiente nativo.
- **No:** Route Handler `app/api/contact/route.ts`. Más código y un endpoint expuesto sin necesidad.
- **Sí:** Zod para validar en servidor. Un único esquema para tipos y validación.
- **No:** validación manual. Más código propenso a errores.
- **Sí:** HTML simple más texto en `lib/contact-email.ts`. Solo añade `resend`.
- **No:** React Email. Dependencias extra para un correo interno.
- **Sí:** terminal de error con "REINTENTAR". Mantiene la estética del template y no pierde lo escrito.
- **No:** mensaje de error inline para fallos de Resend. Solo se usa para errores de validación del servidor.
- **Sí:** honeypot. Filtra bots simples sin almacenamiento.
- **No:** rate limiting en memoria. No es fiable con varias instancias; va en otro spec si llega.
- **Sí:** remitente por defecto `onboarding@resend.dev`. Funciona sin dominio verificado.
- **Sí:** `replyTo` con el correo del usuario. El equipo responde directo desde su cliente.
- **No:** correo de confirmación al usuario. Evita usar el formulario para enviar correo a terceros y no funciona en sandbox.
- **Sí:** CSS al final de `app/arcade-theme.css`. Un solo tema, como en SPEC 01 y SPEC 02.
- **Sí:** reutilizar `RevealObserver` de SPEC 02. Sin código duplicado.

---

## Riesgos

| Riesgo                                                        | Mitigación                                                                                                                                                                             |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clave de Resend filtrada en el repositorio                    | La clave solo vive en `.env.local`. `.gitignore` ignora `.env*` salvo `.env.example`. Revisar el diff antes de commit. Rotar cualquier clave que haya llegado a un archivo versionado. |
| Sandbox de Resend solo entrega al correo dueño de la cuenta   | `CONTACT_TO_EMAIL` debe ser ese correo hasta verificar un dominio. Documentarlo en `.env.example`.                                                                                     |
| `useActionState` resetea el formulario y se pierden los datos | Campos controlados con estado propio, como en el template.                                                                                                                             |
| Server Action ejecutada en prerender con `cacheComponents`    | La acción solo corre en el envío. La página no lee variables de entorno ni datos dinámicos.                                                                                            |
| Inyección de HTML en el correo                                | Escape obligatorio en `buildContactEmail` y criterio de aceptación con `<script>`.                                                                                                     |
| Bots que ignoran el honeypot                                  | Aceptado en este spec. Rate limiting o captcha en un spec futuro.                                                                                                                      |

---

## Qué **no** está en este spec

- Correo de confirmación al usuario.
- Rate limiting o captcha.
- Persistencia de mensajes.
- React Email.
- Dominio propio verificado en Resend.
- Estilos `GAMEPAD` y `Theme variants`.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
