// Lectura y validación de las variables de entorno de Supabase.
//
// Cada getter accede a `process.env.NOMBRE` de forma literal: Next.js solo
// incrusta en el bundle del navegador las variables `NEXT_PUBLIC_` escritas
// así (no admite accesos dinámicos como `process.env[nombre]`).
//
// Sin imports a propósito: `scripts/supabase-check.ts` importa este archivo
// directamente con Node, sin el alias `@/`.

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Revisa .env.local`);
  }
  return value;
}

export function getSupabaseUrl(): string {
  return required(
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
}

export function getSupabasePublishableKey(): string {
  return required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

// Solo código servidor: la usan `admin.ts` y `scripts/supabase-check.ts`.
// En el navegador `process.env.SUPABASE_SECRET_KEY` no existe (sin prefijo
// `NEXT_PUBLIC_`, Next.js nunca la incrusta en el bundle).
export function getSupabaseSecretKey(): string {
  return required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);
}
