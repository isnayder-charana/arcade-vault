# SPEC 04 — Configuración de Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 03
> **Fecha:** 2026-12-15
> **Objetivo:** Conectar la aplicación Next.js al proyecto Supabase remoto existente con clientes tipados, migraciones versionadas y un script que verifica la conexión, sin implementar todavía Auth ni tablas de producto.

---

## Por qué existe este spec

Arcade Vault necesitará Supabase para Auth real, puntuaciones persistentes, Realtime y Edge Functions. Cada una de esas piezas irá en su propio spec. Este spec solo deja la base común lista: dependencias, variables de entorno, clientes de navegador, servidor y admin, Supabase CLI enlazada al proyecto remoto, historial de migraciones y tipos generados.

El proyecto remoto ya existe y está enlazado al MCP de Supabase en `.mcp.json` (`project_ref=nfkdzirvilikootxnuri`). A fecha de este spec tiene 0 tablas en `public` y 0 migraciones.

---

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js`, `@supabase/ssr` y `server-only`.
- Supabase CLI como devDependency (`supabase`).
- `supabase init`: carpeta `supabase/` con `config.jsonc` versionado (formato de la CLI 3.x).
- Enlace de la CLI al proyecto remoto `nfkdzirvilikootxnuri`.
- Migración baseline `supabase/migrations/<timestamp>_init.sql` sin tablas, aplicada al remoto con `db push`.
- Tipos generados en `lib/supabase/database.types.ts`.
- Clientes en `lib/supabase/`:
  - `client.ts`: cliente de navegador con `createBrowserClient` y publishable key.
  - `server.ts`: cliente de servidor con `createServerClient`, publishable key y cookies de `next/headers`.
  - `admin.ts`: cliente solo servidor con secret key, protegido con `import "server-only"`.
  - `env.ts`: lectura y validación de variables de entorno con mensaje de error claro.
- Variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`, documentadas en `.env.example`.
- Scripts pnpm: `db:new`, `db:push`, `db:types` y `supabase:check`.
- Script `scripts/supabase-check.ts` que verifica la publishable key y la secret key contra el proyecto remoto.
- Versionar `.mcp.json`.

**Fuera de alcance (para specs futuros):**

- Auth real (registro, login, cierre de sesión) y sustitución del mock de `components/session-provider.tsx`.
- `proxy.ts` para refrescar la cookie de sesión. Va con el spec de Auth.
- Cambios en `components/auth-form.tsx` (incluido ocultar los botones GOOGLE y GITHUB).
- Tablas de producto (`profiles`, puntuaciones) y políticas RLS.
- Persistir puntuaciones o alimentar el Salón de la Fama desde Supabase.
- Realtime.
- Edge Functions.
- Stack local de Supabase con Docker (`supabase start`).
- Uso de Supabase en cualquier página o componente existente.
- Tests automatizados.

---

## Modelo de datos

Este spec no introduce tablas ni estructuras de datos de producto. La migración baseline solo inicia el historial.

```sql
-- supabase/migrations/<timestamp>_init.sql
-- Baseline de Arcade Vault. Sin cambios de esquema.
-- Inicia el historial de migraciones versionado en el repositorio.
```

```bash
# .env.example
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

```ts
// lib/supabase/env.ts
export function getSupabaseUrl(): string;
export function getSupabasePublishableKey(): string;
export function getSupabaseSecretKey(): string; // solo importable desde código servidor

// lib/supabase/client.ts
export function createClient(): SupabaseClient<Database>;

// lib/supabase/server.ts
export async function createClient(): Promise<SupabaseClient<Database>>;

// lib/supabase/admin.ts
import "server-only";
export function createAdminClient(): SupabaseClient<Database>;
```

```json
// package.json → scripts
{
  "db:new": "supabase migration new",
  "db:push": "supabase db push --remote",
  "db:types": "supabase gen types typescript --remote --schema public > lib/supabase/database.types.ts",
  "supabase:check": "node --env-file=.env.local scripts/supabase-check.ts"
}
```

Convenciones:

- La publishable key tiene formato `sb_publishable_...`. La secret key tiene formato `sb_secret_...`.
- `SUPABASE_SECRET_KEY` nunca lleva prefijo `NEXT_PUBLIC_`.
- `getSupabaseSecretKey` vive en `env.ts`, pero solo `admin.ts` y `scripts/supabase-check.ts` la usan.
- Si falta una variable, `env.ts` lanza `Error("Falta la variable de entorno <NOMBRE>. Revisa .env.local")`.
- `server.ts` sigue el patrón de `@supabase/ssr`: `getAll` / `setAll` sobre `await cookies()`. `setAll` va en `try/catch` porque un Server Component no puede escribir cookies.
- `admin.ts` crea el cliente con `auth: { persistSession: false, autoRefreshToken: false }`.
- `database.types.ts` es generado: no se edita a mano y se excluye de Prettier en `.prettierignore`.
- `scripts/supabase-check.ts` corre con Node 26, que ejecuta TypeScript sin compilar. No usa el alias `@/`.
- Salida de `supabase:check`:
  - Éxito: `✔ publishable key OK` y `✔ secret key OK`, código de salida `0`.
  - Fallo: `✘ <clave> FALLÓ: <motivo>`, código de salida `1`.
- Comprobación de la publishable key: `GET <URL>/auth/v1/health` con cabecera `apikey`, espera `200`.
- Comprobación de la secret key: `auth.admin.listUsers({ perPage: 1 })` sin error.

---

## Plan de implementación

Antes de escribir código Next-específico, leer en `node_modules/next/dist/docs/` lo relativo a `cookies()` de `next/headers`, variables de entorno, `server-only` y su interacción con `cacheComponents` (`app/guides/authentication-with-cache-components.md`).

1. **Dependencias.** `pnpm add @supabase/supabase-js @supabase/ssr server-only` y `pnpm add -D supabase`. Verificación: `pnpm exec supabase --version` imprime la versión.
2. **Variables de entorno.** Revisar el contenido actual de `.env.example` (tiene cambios sin commitear) y añadir las 3 variables de Supabase sin valores. El usuario rellena `.env.local` con las claves del dashboard (Project Settings → API Keys). Verificación: `git diff .env.example` muestra las 3 variables sin valores.
3. **Inicializar CLI.** `pnpm exec supabase init` en la raíz. Confirmar que `supabase/.gitignore` ignora `.temp` y `.branches`. Verificación: existe `supabase/config.jsonc`.
4. **Enlazar proyecto.** El usuario ejecuta `pnpm exec supabase login` (interactivo) y después `pnpm exec supabase link --project-ref nfkdzirvilikootxnuri` (pide la contraseña de la base de datos). Verificación: `pnpm exec supabase migration list --remote` responde sin error.
5. **Scripts.** Añadir `db:new`, `db:push`, `db:types` y `supabase:check` a `package.json`. Añadir `lib/supabase/database.types.ts` a `.prettierignore`. Verificación: `pnpm run` lista los 4 scripts.
6. **Migración baseline.** `pnpm db:new init`, escribir el comentario del modelo de datos y `pnpm db:push`. Verificación: `list_migrations` del MCP o `supabase migration list --remote` muestra `init` en local y remoto.
7. **Tipos.** `pnpm db:types`. Verificación: `lib/supabase/database.types.ts` exporta el tipo `Database`.
8. **Variables y clientes.** Crear `lib/supabase/env.ts`, `client.ts`, `server.ts` y `admin.ts` según el modelo de datos. Ningún archivo existente los importa todavía. Verificación: `pnpm lint` y `pnpm build` pasan.
9. **Script de comprobación.** Crear `scripts/supabase-check.ts` con las dos comprobaciones y la salida definida en las convenciones. Verificación: `pnpm supabase:check` imprime las dos líneas `✔` y sale con código `0`.
10. **Versionar MCP.** Añadir `.mcp.json` al control de versiones. Verificación: `git status` lo muestra como archivo nuevo para commit y no aparece en `.gitignore`.

---

## Criterios de aceptación

- [x] `pnpm lint` termina sin errores.
- [x] `pnpm build` termina sin errores.
- [x] `pnpm exec supabase --version` funciona sin instalación global.
- [x] Existen `supabase/config.jsonc` y `supabase/migrations/<timestamp>_init.sql` versionados.
- [x] El proyecto remoto registra la migración `init` en su historial.
- [x] El proyecto remoto sigue con 0 tablas en `public`.
- [x] `lib/supabase/database.types.ts` existe y exporta `Database`.
- [x] `pnpm db:types` regenera `lib/supabase/database.types.ts` sin cambios si el esquema no cambió.
- [x] `lib/supabase/client.ts`, `server.ts` y `admin.ts` exportan clientes tipados con `Database`.
- [x] `lib/supabase/admin.ts` contiene `import "server-only"`.
- [x] Importar `lib/supabase/admin.ts` desde un componente `"use client"` hace fallar `pnpm build` (prueba manual, se revierte).
- [x] `pnpm supabase:check` con `.env.local` correcto imprime `✔ publishable key OK` y `✔ secret key OK` y sale con código `0`.
- [x] `pnpm supabase:check` con una `SUPABASE_SECRET_KEY` inválida imprime `✘` para la secret key y sale con código `1`.
- [x] `pnpm supabase:check` sin `NEXT_PUBLIC_SUPABASE_URL` muestra el mensaje "Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL" y sale con código `1`.
- [x] `.env.example` documenta las 3 variables sin valores.
- [x] Ninguna clave real (`sb_publishable_`, `sb_secret_`) aparece en archivos versionados (`git grep`).
- [x] Ninguna variable `NEXT_PUBLIC_` contiene la secret key.
- [x] `.mcp.json` está versionado.
- [x] Las páginas existentes (`/`, `/games`, `/games/<id>/play`, `/login`, `/about`, `/salon-de-la-fama`) se comportan igual que antes.

---

## Decisiones

- **Sí:** solo infraestructura en este spec. Auth, puntuaciones, Realtime y Edge Functions tienen cada uno su spec.
- **No:** incluir Auth ahora. Se decidió separar la configuración de la funcionalidad.
- **Sí:** desarrollar contra el proyecto remoto existente. Sin Docker ni stack local.
- **No:** Supabase CLI local con `supabase start`. Más infraestructura sin necesidad inmediata.
- **Sí:** migraciones versionadas en `supabase/migrations` y aplicadas con `db push`. Historial reproducible y revisable en PR.
- **No:** cambios de esquema solo por MCP o dashboard. Se pierde el historial.
- **Sí:** migración baseline sin tablas. Valida el flujo sin añadir tablas sin uso de producto.
- **No:** tabla `public.app_meta` para comprobar la conexión. Tabla que no aporta al producto.
- **Sí:** Supabase CLI como devDependency. Versión fijada en el repo y lista para Edge Functions.
- **No:** instalación global. Versión distinta en cada máquina.
- **Sí:** `supabase/config.jsonc`, el formato que genera la CLI 3.x. **No:** bajar a la CLI 2.x para obtener `config.toml`.
- **Sí:** `--remote` explícito en `db push`, `gen types` y `migration list`. La CLI 3.x apunta al stack local por defecto, y `--linked` está deprecado (se elimina en v4).
- **Sí:** tipos generados en `lib/supabase/database.types.ts` con `pnpm db:types`.
- **Sí:** publishable key y secret key con nombres nuevos (`sb_publishable_`, `sb_secret_`). Claves revocables por separado.
- **No:** anon key legacy. Formato JWT antiguo.
- **Sí:** cliente admin desde ya, protegido con `server-only`. Lo usará el script de comprobación y specs futuros.
- **Sí:** script `pnpm supabase:check` para verificar la conexión. Sin endpoint público.
- **No:** Route Handler `/api/health/supabase`. Queda expuesto públicamente.
- **No:** `proxy.ts` de refresco de sesión. Sin usuarios no hay sesión que refrescar; va con el spec de Auth.
- **Sí:** versionar `.mcp.json`. El `project_ref` no es secreto y el MCP autentica por OAuth.
- **Anotado para el spec de Auth:** sin confirmación de correo al registrarse, por el límite del SMTP por defecto de Supabase.
- **Anotado para el spec de Auth:** OAuth fuera de alcance; los botones GOOGLE y GITHUB se ocultan.
- **Anotado para el spec de Auth:** las puntuaciones siguen en memoria y "JUGAR COMO INVITADO" se mantiene.

---

## Riesgos

| Riesgo                                                                  | Mitigación                                                                                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Secret key filtrada al navegador o al repositorio                       | Sin prefijo `NEXT_PUBLIC_`. `import "server-only"` en `admin.ts`. `.env*` ignorado salvo `.env.example`. `git grep sb_secret_`. |
| Secret key commiteada por error                                         | Rotarla en el dashboard de inmediato. Revisar el diff antes de cada commit.                                                     |
| `cookies()` en `server.ts` rompe el prerender con `cacheComponents`     | Ninguna página usa `server.ts` en este spec. Los specs que lo usen deben leerlo dentro de `<Suspense>`.                         |
| `supabase login` y `link` son interactivos y no los puede correr Claude | El usuario los ejecuta con `! pnpm exec supabase login` en la sesión.                                                           |
| `db push` aplica directo al remoto compartido                           | Este spec solo aplica una migración vacía. Revisar cada migración futura antes de `db push`.                                    |
| `.env.example` tiene cambios sin commitear de origen desconocido        | Paso 2 revisa su contenido antes de añadir variables.                                                                           |
| La redirección `>` de `db:types` se comporta distinto en Windows        | Verificar en el paso 7 que el archivo se genera en UTF-8 y sin mensajes de la CLI mezclados.                                    |

---

## Qué **no** está en este spec

- Auth real y sustitución del mock de sesión.
- `proxy.ts` de refresco de sesión.
- Cambios en el formulario de acceso.
- Tablas de producto y políticas RLS.
- Persistencia de puntuaciones.
- Realtime.
- Edge Functions.
- Stack local de Supabase.
- Tests automatizados.

Cada uno de ellos, si llega, va en su propio spec.
