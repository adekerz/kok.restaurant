import { expect, type Page } from "@playwright/test";

/** PIN тестовых учёток из драйвера в памяти. */
export const PIN = {
  waiter: "111111",
  manager: "222222",
  admin: "333333",
  lockout: "444444",
} as const;

export async function signIn(page: Page, name: RegExp, pin: string) {
  await page.goto("/login");
  await page.getByRole("button", { name }).click();
  for (const digit of pin) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
}

/** Вход и ожидание главной: каркас портала с меню разделов. */
export async function signInAndWait(page: Page, name: RegExp, pin: string) {
  await signIn(page, name, pin);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: /Добрый день/ })).toBeVisible();
}

/**
 * Сообщение об ошибке именно экрана входа: role="alert" есть и у
 * анонсера маршрутов Next, он бы совпал тоже.
 */
export function loginAlert(page: Page, name: RegExp) {
  return page.getByRole("region", { name }).getByRole("alert");
}

/** Раздел текущей страницы: Next держит в DOM скрытое дерево прошлого маршрута. */
export function section(page: Page, heading: string) {
  return page
    .locator("main")
    .filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
}

/** Открыть форму записи: плавающая кнопка на телефоне, кнопка в шапке на ПК. */
export async function openComposer(page: Page) {
  await page.getByRole("button", { name: "Запись", exact: true }).first().click();
  const sheet = page.locator("dialog[open]");
  await expect(sheet).toBeVisible();
  return sheet;
}

export async function addEntry(
  page: Page,
  options: {
    tags: string[];
    note: string;
    table?: string;
    needsAction?: boolean;
  },
) {
  const sheet = await openComposer(page);
  if (options.table) {
    await sheet.getByRole("button", { name: `Стол ${options.table}`, exact: true }).click();
  }
  for (const tag of options.tags) {
    await sheet.getByRole("button", { name: tag, exact: true }).click();
  }
  await sheet.locator("textarea[name=note]").fill(options.note);
  if (options.needsAction) await sheet.locator("input[name=needsAction]").check();
  await sheet.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(sheet).toBeHidden();
}

/** Страница не должна ехать вбок: это основной способ сломать телефон. */
export async function expectNoSideScroll(page: Page, where: string) {
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(sizes.scrollWidth, `горизонтальная прокрутка на экране «${where}»`).toBeLessThanOrEqual(
    sizes.clientWidth,
  );
}

/**
 * Видимые элементы, которые вылезают за правый край окна. Полоса чипов
 * прокручивается внутри себя — её содержимое не в счёт.
 */
export async function clippedElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const element of Array.from(document.querySelectorAll("main *, header *, nav *, aside *"))) {
      if (element.closest(".no-scrollbar") || element.closest("dialog:not([open])")) continue;
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > width + 1 || rect.left < -1) {
        out.push(`${element.tagName.toLowerCase()} «${(element.textContent ?? "").trim().slice(0, 40)}»`);
      }
    }
    return out;
  });
}
