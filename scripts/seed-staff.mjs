/**
 * Заводит сотрудника напрямую в базе.
 *
 * Нужен один раз, чтобы появился первый администратор: дальше сотрудников
 * заводят из интерфейса. Работает с сервисным ключом, поэтому запускается
 * только локально.
 *
 *   npm run seed -- --name "Ерсултан" --role admin
 *
 * PIN спрашивается в терминале и не печатается. Его можно передать
 * переменной KOK_SEED_PIN, но тогда он осядет в истории оболочки.
 */
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";

import { hashPin, isValidPinFormat } from "../src/lib/auth/pin.ts";

const ROLES = ["waiter", "manager", "admin"];

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function askHidden(query) {
  return new Promise((resolve) => {
    const stdout = process.stdout;
    const write = stdout.write.bind(stdout);
    const rl = createInterface({ input: process.stdin, output: stdout, terminal: true });

    rl.question(query, (answer) => {
      stdout.write = write;
      write("\n");
      rl.close();
      resolve(answer.trim());
    });

    // Глушим эхо сразу после того, как приглашение уже напечатано.
    stdout.write = (chunk, encoding, callback) => {
      if (typeof encoding === "function") callback = encoding;
      if (typeof callback === "function") callback();
      return true;
    };
  });
}

const name = arg("name")?.trim();
const role = arg("role")?.trim();

if (!name) fail("Укажите имя: npm run seed -- --name \"Имя\" --role admin");
if (!ROLES.includes(role)) fail(`Укажите роль одну из: ${ROLES.join(", ")}`);

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  fail("Нужны SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в .env.local");
}

const pin = process.env.KOK_SEED_PIN?.trim() || (await askHidden("PIN (6 цифр): "));
if (!isValidPinFormat(pin)) fail("PIN должен состоять ровно из шести цифр");

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error } = await supabase
  .from("staff")
  .insert({ name, role, pin_hash: await hashPin(pin) })
  .select("id, name, role")
  .single();

if (error) fail(`Supabase: ${error.message}`);

console.log(`Добавлен ${data.name} (${data.role}), id ${data.id}`);
