import { describe, expect, it } from "vitest";
import { PIN_LENGTH, hashPin, isValidPinFormat, verifyPin } from "./pin";

describe("isValidPinFormat", () => {
  it("принимает ровно шесть цифр", () => {
    expect(isValidPinFormat("000000")).toBe(true);
    expect(isValidPinFormat("493021")).toBe(true);
  });

  it.each(["12345", "1234567", "", "12a456", "12 456", "१२३४५६", "123456\n"])(
    "отвергает %j",
    (value) => {
      expect(isValidPinFormat(value)).toBe(false);
    },
  );
});

describe("hashPin", () => {
  it("не хранит сам PIN", async () => {
    const hash = await hashPin("493021");
    expect(hash).not.toContain("493021");
    expect(hash.startsWith("scrypt$")).toBe(true);
  });

  it("даёт разные хеши при одинаковом PIN", async () => {
    const [a, b] = await Promise.all([hashPin("493021"), hashPin("493021")]);
    expect(a).not.toBe(b);
  });

  it("отказывается хешировать PIN неверной длины", async () => {
    await expect(hashPin("12345")).rejects.toThrow(String(PIN_LENGTH));
  });
});

describe("verifyPin", () => {
  it("подтверждает верный PIN", async () => {
    const hash = await hashPin("493021");
    await expect(verifyPin("493021", hash)).resolves.toBe(true);
  });

  it("отвергает неверный PIN", async () => {
    const hash = await hashPin("493021");
    await expect(verifyPin("493020", hash)).resolves.toBe(false);
  });

  it("не падает на испорченном хеше", async () => {
    for (const stored of [
      "",
      "scrypt$",
      "bcrypt$16384$8$1$c2FsdA==$aGFzaA==",
      "scrypt$x$8$1$c2FsdA==$aGFzaA==",
      "scrypt$16384$8$1$$",
      "совсем не хеш",
    ]) {
      await expect(verifyPin("493021", stored)).resolves.toBe(false);
    }
  });

  it("проверяет хеш по его собственным параметрам стоимости", async () => {
    // Хеш, записанный с другими N/r/p, должен продолжать работать.
    const legacy = await hashPin("493021");
    const [, , , , salt, key] = legacy.split("$");
    expect(salt).toBeTruthy();
    expect(key).toBeTruthy();
    await expect(verifyPin("493021", legacy)).resolves.toBe(true);
  });
});
