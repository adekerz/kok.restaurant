import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { requireEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Клиент с сервисным ключом. Политик RLS в проекте нет, поэтому весь доступ
 * к данным идёт отсюда и только с сервера. Ключ не должен попадать ни в один
 * модуль, который может оказаться в клиентском бандле.
 */
let cached: SupabaseClient<Database> | undefined;

export function supabaseAdmin(): SupabaseClient<Database> {
  if (!cached) {
    cached = createClient<Database>(
      requireEnv("SUPABASE_URL"),
      requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
  }
  return cached;
}
