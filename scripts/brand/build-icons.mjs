/**
 * Иконки KÖK из векторной монограммы гайдлайна.
 *
 * Запуск: node scripts/brand/build-icons.mjs
 * (сначала python scripts/brand/extract-patterns.py — он пишет monogram.svg).
 *
 * - src/app/icon.svg        favicon; цвет меняется по теме браузера;
 * - public/icon-192.png,
 *   public/icon-512.png     иконки PWA на глубоком синем бренда;
 * - public/icon-maskable-512.png  с запасом под маску Android (80 %);
 * - public/apple-touch-icon.png   180 px, iOS сам скругляет углы;
 * - src/app/favicon.ico     16 и 32 px для старых браузеров.
 *
 * PNG рендерит Chromium из Playwright — тот же движок, что и у пользователей.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const write = (path, data) => writeFileSync(new URL(path, root), data);

const DEEP = "#1c364c";
const SKY = "#a6c0d9";
const NIGHT = "#0e1822";

const mono = read("public/brand/monogram.svg");
const viewBox = mono.match(/viewBox="([^"]+)"/)[1];
const [, , mw, mh] = viewBox.split(" ").map(Number);
const inner = mono.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");

/** Квадратная иконка: монограмма по центру, занимает долю scale по высоте. */
function square({ size, background, color, scale, radius = 0, media = "" }) {
  const h = size * scale;
  const w = (h * mw) / mh;
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${media}
<rect class="bg" width="${size}" height="${size}" rx="${radius}" fill="${background}"/>
<svg class="fg" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" viewBox="${viewBox}" fill="${color}">${inner}</svg>
</svg>`;
}

// Favicon: на светлой вкладке — синяя плашка, на тёмной — светло-синяя.
const favicon = square({
  size: 64,
  background: DEEP,
  color: SKY,
  scale: 0.74,
  radius: 14,
  media: `<style>@media (prefers-color-scheme: dark){.bg{fill:${SKY}}.fg{fill:${NIGHT}}}</style>`,
});
write("src/app/icon.svg", favicon);

const pngs = [
  ["public/icon-192.png", square({ size: 192, background: DEEP, color: SKY, scale: 0.66 })],
  ["public/icon-512.png", square({ size: 512, background: DEEP, color: SKY, scale: 0.66 })],
  // Маска Android срезает всё за пределами центрального круга 80 %.
  ["public/icon-maskable-512.png", square({ size: 512, background: DEEP, color: SKY, scale: 0.5 })],
  ["public/apple-touch-icon.png", square({ size: 180, background: DEEP, color: SKY, scale: 0.62 })],
  ["public/favicon-32.png", square({ size: 32, background: DEEP, color: SKY, scale: 0.78, radius: 6 })],
  ["public/favicon-16.png", square({ size: 16, background: DEEP, color: SKY, scale: 0.82, radius: 3 })],
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const rendered = {};
for (const [path, svg] of pngs) {
  const size = Number(svg.match(/width="(\d+)"/)[1]);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
  );
  rendered[path] = await page.locator("svg").first().screenshot({ omitBackground: true });
  if (!path.startsWith("public/favicon-")) write(path, rendered[path]);
}
await browser.close();

// ICO с PNG внутри: так умеют все браузеры с Vista и IE11.
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}
write(
  "src/app/favicon.ico",
  ico([
    { size: 16, data: rendered["public/favicon-16.png"] },
    { size: 32, data: rendered["public/favicon-32.png"] },
  ]),
);

console.log("Иконки собраны:", ["src/app/icon.svg", "src/app/favicon.ico", ...pngs.map(([p]) => p).filter((p) => !p.startsWith("public/favicon-"))].join(", "));
