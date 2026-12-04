/**
 * Проверяет, что серверные секреты не попали в то, что уезжает в браузер.
 *
 * Запускается после next build и просматривает клиентские чанки и уже
 * отрисованный HTML. Любое совпадение — повод остановить выпуск.
 */
import { readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = [".next/static", ".next/server/app"];
const SCAN_EXTENSIONS = [".js", ".mjs", ".html", ".txt", ".json", ".rsc"];

/** Имена переменных, которых в клиентском коде быть не должно. */
const FORBIDDEN_NAMES = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SESSION_SECRET",
  "service_role",
];

/** Значения секретов из окружения, если они заданы. */
const FORBIDDEN_VALUES = ["SUPABASE_SERVICE_ROLE_KEY", "SESSION_SECRET"]
  .map((name) => [name, process.env[name]])
  .filter(([, value]) => typeof value === "string" && value.length >= 16);

async function* walk(dir) {
  let items;
  try {
    items = await readdir(dir, { withFileTypes: true });
  } catch {
    return; // каталога может не быть — например, .next/server/app без страниц
  }
  for (const item of items) {
    const full = join(dir, item.name);
    if (item.isDirectory()) yield* walk(full);
    else if (SCAN_EXTENSIONS.some((ext) => item.name.endsWith(ext))) yield full;
  }
}

const hits = [];
let scanned = 0;

for (const dir of SCAN_DIRS) {
  for await (const file of walk(join(ROOT, dir))) {
    scanned += 1;
    const content = readFileSync(file, "utf8");

    for (const name of FORBIDDEN_NAMES) {
      if (content.includes(name)) {
        hits.push(`${relative(ROOT, file)}: встречается «${name}»`);
      }
    }
    for (const [name, value] of FORBIDDEN_VALUES) {
      if (content.includes(value)) {
        hits.push(`${relative(ROOT, file)}: значение ${name} попало в сборку`);
      }
    }
  }
}

if (scanned === 0) {
  console.error("Нечего проверять: сначала выполните next build");
  process.exit(1);
}

if (hits.length > 0) {
  console.error(`\nСекреты в клиентской сборке (${hits.length}):\n`);
  for (const hit of hits) console.error(`  ${hit}`);
  console.error("");
  process.exit(1);
}

const checkedValues = FORBIDDEN_VALUES.map(([name]) => name).join(", ") || "нет";
console.log(
  `Проверено файлов: ${scanned}. Секретов не найдено ` +
    `(имена: ${FORBIDDEN_NAMES.join(", ")}; значения из окружения: ${checkedValues}).`,
);
