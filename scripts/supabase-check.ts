// Comprueba la conexión con el proyecto Supabase remoto.
//
// Uso: `pnpm supabase:check` (Node carga `.env.local` con `--env-file`).
// Node 26 ejecuta este TypeScript sin compilar: sin alias `@/` y con la
// extensión `.ts` en los imports relativos.

import { createClient } from "@supabase/supabase-js";

import {
  getSupabasePublishableKey,
  getSupabaseSecretKey,
  getSupabaseUrl,
} from "../lib/supabase/env.ts";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// GET <URL>/auth/v1/health con la publishable key: espera 200.
async function checkPublishableKey(): Promise<void> {
  const response = await fetch(`${getSupabaseUrl()}/auth/v1/health`, {
    headers: { apikey: getSupabasePublishableKey() },
  });
  if (response.status !== 200) {
    throw new Error(`HTTP ${response.status} en /auth/v1/health`);
  }
}

// auth.admin.listUsers con la secret key: solo funciona con permisos de admin.
async function checkSecretKey(): Promise<void> {
  const supabase = createClient(getSupabaseUrl(), getSupabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.admin.listUsers({ perPage: 1 });
  if (error) {
    throw new Error(error.message);
  }
}

const checks: Array<[name: string, run: () => Promise<void>]> = [
  ["publishable key", checkPublishableKey],
  ["secret key", checkSecretKey],
];

let failed = false;

for (const [name, run] of checks) {
  try {
    await run();
    console.log(`✔ ${name} OK`);
  } catch (error) {
    failed = true;
    console.error(`✘ ${name} FALLÓ: ${errorMessage(error)}`);
  }
}

process.exit(failed ? 1 : 0);
