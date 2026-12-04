import { fakeDriver } from "./fake-driver";
import { supabaseDriver } from "./supabase-driver";
import type { DataDriver } from "./types";

/**
 * Выбор драйвера данных.
 *
 * По умолчанию — Supabase. Фальшивый драйвер включается только переменной
 * KOK_DATA_DRIVER=fake для e2e-прогона и наглухо запрещён на Vercel.
 * Оба импорта статические: динамический require в ESM-сборке Next ненадёжен,
 * а лишние несколько килобайт серверного кода того не стоят.
 */
function pick(): DataDriver {
  if (process.env.KOK_DATA_DRIVER !== "fake") {
    return supabaseDriver;
  }
  // Превью-сборкам фальшивый драйвер нужен: боевому ключу Supabase там
  // не место. На продакшене он недопустим ни при каких обстоятельствах.
  if (process.env.VERCEL_ENV === "production") {
    throw new Error(
      "KOK_DATA_DRIVER=fake недопустим на продакшене: это драйвер для тестов",
    );
  }
  return fakeDriver;
}

let cached: DataDriver | undefined;

export function data(): DataDriver {
  cached ??= pick();
  return cached;
}

export type * from "./types";
