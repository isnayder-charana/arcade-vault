import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";

// Cliente público con la publishable key y sin cookies: solo lee lo que RLS
// deja ver a `anon`. Es el único cliente válido dentro de `"use cache"`,
// porque no depende de la petición (a diferencia de `server.ts`).
export function createPublicClient(): SupabaseClient<Database> {
  return createClient<Database>(getSupabaseUrl(), getSupabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
