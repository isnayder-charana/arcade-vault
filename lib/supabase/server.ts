import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import type { Database } from "@/lib/supabase/database.types";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";

// Cliente de servidor, para Server Components, Server Functions y Route
// Handlers. Lee la sesión de las cookies de la petición.
//
// Con `cacheComponents`, `cookies()` es una API de petición: quien use este
// cliente en un Server Component debe hacerlo dentro de un `<Suspense>` y
// nunca dentro de `"use cache"`.
export async function createClient(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Un Server Component no puede escribir cookies. Se ignora: el
            // refresco de sesión irá en `proxy.ts` con el spec de Auth.
          }
        },
      },
    },
  );
}
