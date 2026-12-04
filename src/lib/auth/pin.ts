/**
 * Хеширование PIN.
 *
 * scrypt из node:crypto, без нативной сборки и внешних зависимостей.
 * PIN из шести цифр — это всего миллион комбинаций, поэтому стойкость даёт
 * не столько хеш, сколько блокировка после пяти неверных попыток.
 */
import {
  randomBytes,
  scrypt,
  type ScryptOptions,
  timingSafeEqual,
} from "node:crypto";

// promisify теряет перегрузку scrypt с options, поэтому обёртка своя.
function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export const PIN_LENGTH = 6;

const COST = 16384; // N
const BLOCK_SIZE = 8; // r
const PARALLELISM = 1; // p
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const PREFIX = "scrypt";

const PIN_PATTERN = /^[0-9]{6}$/;

export function isValidPinFormat(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

async function derive(pin: string, salt: Buffer): Promise<Buffer> {
  return scryptAsync(pin.normalize("NFKC"), salt, KEY_LENGTH, {
    N: COST,
    r: BLOCK_SIZE,
    p: PARALLELISM,
    // 128 * N * r = 16 МиБ, значение по умолчанию (32 МиБ) этого не покрывает
    // с запасом только при p > 1, поэтому задаём явно.
    maxmem: 64 * 1024 * 1024,
  });
}

/** Возвращает строку вида scrypt$N$r$p$соль$хеш для staff.pin_hash. */
export async function hashPin(pin: string): Promise<string> {
  if (!isValidPinFormat(pin)) {
    throw new Error(`PIN должен состоять ровно из ${PIN_LENGTH} цифр`);
  }
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(pin, salt);
  return [
    PREFIX,
    COST,
    BLOCK_SIZE,
    PARALLELISM,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

/**
 * Сверяет PIN с сохранённым хешем. На повреждённой или чужой строке
 * возвращает false, а не бросает: вызов идёт из обработчика входа.
 */
export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PREFIX) {
    return false;
  }

  const [, costRaw, blockRaw, parallelRaw, saltRaw, keyRaw] = parts;
  const N = Number(costRaw);
  const r = Number(blockRaw);
  const p = Number(parallelRaw);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltRaw, "base64");
    expected = Buffer.from(keyRaw, "base64");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }

  let actual: Buffer;
  try {
    actual = await scryptAsync(pin.normalize("NFKC"), salt, expected.length, {
      N,
      r,
      p,
      maxmem: 64 * 1024 * 1024,
    });
  } catch {
    return false;
  }

  return timingSafeEqual(actual, expected);
}
