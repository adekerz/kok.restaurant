import { mkdirSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { PIN, clippedElements, expectNoSideScroll, signInAndWait } from "./helpers";

/**
 * Скриншоты для приёмки: телефон, планшет и ПК в обеих темах.
 * Заодно проверяем то, что на глаз легко пропустить: горизонтальную
 * прокрутку и элементы, вылезающие за край окна.
 */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];
const THEMES = ["light", "dark"] as const;
const SCREENS = [
  { path: "/", name: "главная" },
  { path: "/logbook", name: "логбук" },
  { path: "/announcements", name: "объявления" },
  { path: "/tasks", name: "задачи" },
];
const OUT = "docs/screenshots/stage3";

for (const theme of THEMES) {
  for (const size of WIDTHS) {
    test(`экраны ${size.width}px, тема ${theme}`, async ({ browser }) => {
      mkdirSync(OUT, { recursive: true });
      const context = await browser.newContext({
        viewport: size,
        colorScheme: theme,
        hasTouch: size.width < 768,
        locale: "ru-RU",
        timezoneId: "Asia/Almaty",
      });
      const page = await context.newPage();

      await page.goto("/login");
      await expectNoSideScroll(page, `вход ${size.width}`);
      await page.screenshot({ path: `${OUT}/${size.width}-${theme}-вход.png` });

      await signInAndWait(page, /Данияр/, PIN.manager);
      for (const screen of SCREENS) {
        await page.goto(screen.path);
        await expect(page.locator("main h1").first()).toBeVisible();
        await expectNoSideScroll(page, `${screen.name} ${size.width}`);
        expect(await clippedElements(page), `обрезано на «${screen.name}» ${size.width}`).toEqual([]);
        await page.screenshot({ path: `${OUT}/${size.width}-${theme}-${screen.name}.png`, fullPage: size.width >= 768 });
      }

      // Форма «Запись по столу».
      await page.goto("/logbook");
      await page.getByRole("button", { name: "Запись", exact: true }).first().click();
      const sheet = page.locator("dialog[open]");
      await sheet.getByRole("button", { name: "Стол 112", exact: true }).click();
      await sheet.getByRole("button", { name: "Жалоба", exact: true }).click();
      await sheet.getByRole("button", { name: "Долгая подача", exact: true }).click();
      await sheet.locator("textarea[name=note]").fill("Горячее ждали 35 минут, извинились");
      await expect(sheet.getByRole("button", { name: "Сохранить и следующий стол" })).toBeEnabled();
      expect(await clippedElements(page), `обрезано в форме ${size.width}`).toEqual([]);
      await page.screenshot({ path: `${OUT}/${size.width}-${theme}-форма.png` });

      await context.close();
    });
  }
}
