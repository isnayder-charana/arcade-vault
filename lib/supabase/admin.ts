import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseSecretKey, getSupabaseUrl } from "@/lib/supabase/env";

// Cliente con la secret key: ignora RLS. Solo servidor; `server-only` hace
// fallar el build si un Client Component lo importa.
export function createAdminClient(): SupabaseClient<Database> {
  return createClient<Database>(getSupabaseUrl(), getSupabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
