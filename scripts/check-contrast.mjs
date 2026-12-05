/**
 * Контраст текста в обеих темах.
 *
 * Читает токены из src/app/globals.css (светлая тема — :root, тёмная —
 * :root[data-theme="dark"]) и проверяет каждую пару «текст на фоне»,
 * которая реально встречается в интерфейсе. Порог — WCAG AA, 4.5:1.
 * Падает с ненулевым кодом, если хоть одна пара не дотягивает.
 */
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function block(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Нет блока ${selector} в globals.css`);
  const end = css.indexOf("}", start);
  const tokens = {};
  for (const match of css.slice(start, end).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)) {
    tokens[match[1]] = match[2];
  }
  return tokens;
}

// Тёмная тема задана дважды: по настройке системы и переключателем.
// Если блоки разъедутся, проверка одного ничего не скажет о другом.
const systemDark = block(':root:not([data-theme="light"])');
const explicitDark = block(':root[data-theme="dark"]');
if (JSON.stringify(systemDark) !== JSON.stringify(explicitDark)) {
  console.error("Тёмная тема по системе и по переключателю различаются");
  process.exit(1);
}

// Тёмно-синий текст на светло-синей кнопке задан в разметке напрямую:
// он один в обеих темах, как и сама кнопка.
const DEEP = { deep: "#1c364c" };

const THEMES = {
  светлая: { ...block(":root"), ...DEEP },
  тёмная: { ...block(':root[data-theme="dark"]'), ...DEEP },
};

/** [текст, фон, где встречается] */
const PAIRS = [
  ["ink", "canvas", "основной текст на фоне"],
  ["ink", "surface", "текст в карточке"],
  ["ink", "surface-sunken", "текст в утопленной плашке"],
  ["ink", "accent-soft", "текст в объявлении"],
  ["ink-muted", "canvas", "вторичный текст на фоне"],
  ["ink-muted", "surface", "вторичный текст в карточке"],
  ["ink-muted", "surface-sunken", "вторичный текст в плашке"],
  ["on-primary", "primary", "кнопка"],
  ["on-primary", "primary-hover", "нажатая кнопка"],
  ["accent-ink", "surface", "ссылка"],
  ["accent-ink", "accent-soft", "чип объявления"],
  ["attention", "surface", "«Требует действий»"],
  ["attention", "attention-soft", "ошибка"],
  ["ash-ink", "ash-soft", "пепельный чип тега"],
  ["success", "surface", "«Решено»"],
  ["success", "success-soft", "плашка успеха"],
  ["sidebar-ink", "sidebar", "пункт сайдбара"],
  ["sidebar-muted", "sidebar", "подпись в сайдбаре"],
  ["sidebar-ink", "sidebar-active", "активный пункт сайдбара"],
  ["ink-muted", "accent-soft", "подпись в объявлении"],
  ["surface", "attention", "бейдж и выбранный чип «Требует действий»"],
  ["deep", "accent", "кнопка «Запись» в шапке главной, бейдж сайдбара"],
];

const MIN = 4.5;

function luminance(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

let failed = 0;
for (const [theme, tokens] of Object.entries(THEMES)) {
  console.log(`\n${theme} тема`);
  for (const [fg, bg, where] of PAIRS) {
    if (!tokens[fg] || !tokens[bg]) {
      console.log(`  ✗ нет токена --${tokens[fg] ? bg : fg}`);
      failed += 1;
      continue;
    }
    const ratio = contrast(tokens[fg], tokens[bg]);
    const ok = ratio >= MIN;
    if (!ok) failed += 1;
    console.log(
      `  ${ok ? "✓" : "✗"} ${ratio.toFixed(2).padStart(5)}:1  --${fg} на --${bg} (${where})`,
    );
  }
}

if (failed > 0) {
  console.error(`\nКонтраст ниже ${MIN}:1 у ${failed} пар`);
  process.exit(1);
}
console.log(`\nВсе пары не ниже ${MIN}:1`);
