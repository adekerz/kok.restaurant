/**
 * Переменные окружения сервера.
 *
 * Ни одна из них не имеет префикса NEXT_PUBLIC_, поэтому Next не вставляет
 * их в клиентский бандл. Проверяет это scripts/check-client-bundle.mjs.
 */

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Не задана переменная окружения ${name}. ` +
        "Локально она берётся из .env.local, на проде — из настроек Vercel.",
    );
  }
  return value;
}
