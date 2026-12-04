import { expect, test, type Page } from "@playwright/test";

/** PIN тестовых учёток из драйвера в памяти. */
const PIN = {
  waiter: "111111",
  manager: "222222",
  admin: "333333",
  lockout: "444444",
} as const;

const ADD = "+ Запись";

async function signIn(page: Page, name: RegExp, pin: string) {
  await page.goto("/login");
  await page.getByRole("button", { name }).click();
  for (const digit of pin) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
}

async function signInAndWait(page: Page, name: RegExp, pin: string) {
  await signIn(page, name, pin);
  await expect(page.getByRole("button", { name: ADD })).toBeVisible();
}

/**
 * Сообщение об ошибке именно экрана входа: role="alert" есть и у
 * анонсера маршрутов Next, он бы совпал тоже.
 */
function loginAlert(page: Page, name: RegExp) {
  return page.getByRole("region", { name }).getByRole("alert");
}

/** Раздел текущей страницы: Next держит в DOM скрытое дерево прошлого маршрута. */
function section(page: Page, heading: string) {
  return page
    .locator("main")
    .filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
}

/** Страница не должна ехать вбок: это основной способ сломать телефон. */
async function expectNoSideScroll(page: Page, where: string) {
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    sizes.scrollWidth,
    `горизонтальная прокрутка на экране «${where}»`,
  ).toBeLessThanOrEqual(sizes.clientWidth);
}

async function addEntry(
  page: Page,
  options: { tag: string; note: string; table?: string; needsAction?: boolean },
) {
  await page.getByRole("button", { name: ADD }).click();
  const sheet = page.locator("dialog");
  await sheet
    .getByRole("button", { name: options.tag, exact: true })
    .click();
  await sheet.locator("textarea[name=note]").fill(options.note);
  if (options.table) {
    await sheet
      .locator("select[name=tableCode]")
      .selectOption(options.table);
  }
  if (options.needsAction !== undefined) {
    const flag = sheet.locator("input[name=needsAction]");
    if (options.needsAction) await flag.check();
    else await flag.uncheck();
  }
  await sheet.getByRole("button", { name: "Сохранить" }).click();
  await expect(sheet).toBeHidden();
}

test("официант входит по PIN и видит свою запись в ленте", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await addEntry(page, {
    tag: "Сервис",
    note: "Долгая подача горячего, гость ждал сорок минут",
    table: "110",
    needsAction: true,
  });

  const entry = page.locator("article").filter({ hasText: "Долгая подача" });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText("Стол 110");
  await expect(entry).toContainText("Айгерим");
  await expect(entry).toContainText("Требует действий");
});

test("лента и вкладка «Задачи» показывают одно число открытых задач", async ({
  page,
}) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await addEntry(page, {
    tag: "Оборудование",
    note: "Не морозит холодильник в баре",
    needsAction: true,
  });

  // Счётчик на чипе фильтра.
  const chip = page.getByRole("button", { name: /^Требует действий/ });
  const chipText = (await chip.innerText()).replace(/\s+/g, " ");
  const inFeed = Number(chipText.match(/(\d+)$/)?.[1]);
  expect(inFeed).toBeGreaterThan(0);

  await page.getByRole("link", { name: "Задачи" }).click();
  const heading = section(page, "Задачи");
  await expect(heading).toBeVisible();
  const inTab = await heading.locator("ol > li").count();

  expect(inTab, "лента и вкладка расходятся").toBe(inFeed);
});

test("закрытая задача перестаёт подсвечивать запись и подписывается именем", async ({
  page,
}) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await page.getByRole("link", { name: "Задачи" }).click();
  const task = section(page, "Задачи")
    .locator("article")
    .filter({ hasText: "Не морозит холодильник" });
  await task.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText(/Сделано · \d+/)).toBeVisible();

  await page.getByRole("link", { name: "Логбук" }).click();
  const entry = page
    .locator("article")
    .filter({ hasText: "Не морозит холодильник" })
    .first();
  await expect(entry).toContainText("Решено · Данияр");
  await expect(entry).not.toContainText("Требует действий");
});

test("у записи ровно один тег, а у объявления нет ни стола, ни флага", async ({
  page,
}) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.getByRole("button", { name: ADD }).click();
  const sheet = page.locator("dialog");

  await sheet.getByRole("button", { name: "Гости", exact: true }).click();
  await sheet.getByRole("button", { name: "Сервис", exact: true }).click();
  // Выбор одиночный: второй тег заменяет первый.
  await expect(
    sheet.getByRole("button", { name: "Гости", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(
    sheet.getByRole("button", { name: "Сервис", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await sheet.getByRole("button", { name: "Объявление", exact: true }).click();
  await expect(sheet.locator("select[name=tableCode]")).toHaveCount(0);
  await expect(sheet.locator("input[name=needsAction]")).toHaveCount(0);
  await expect(sheet.getByText("Объявление видит вся смена")).toBeVisible();
});

test("без тега запись не отправить", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("button", { name: ADD }).click();
  await page.locator("textarea[name=note]").fill("Текст без тега");
  await expect(
    page.locator("dialog").getByRole("button", { name: "Выберите тег" }),
  ).toBeDisabled();
});

test("автор правит свою запись, официант чужую не удаляет", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await addEntry(page, { tag: "Гости", note: "Гость просил плет" });
  const entry = page.locator("article").filter({ hasText: "Гость просил" });

  await entry.getByRole("button", { name: "Исправить" }).click();
  const sheet = page.locator("dialog");
  await expect(sheet.getByRole("heading", { name: "Исправить запись" })).toBeVisible();
  await sheet.locator("textarea[name=note]").fill("Гость просил плед");
  await sheet.getByRole("button", { name: "Сохранить" }).click();

  await expect(
    page.locator("article").filter({ hasText: "Гость просил плед" }),
  ).toBeVisible();

  // Официанту удаление недоступно даже на своей записи.
  await expect(page.getByRole("button", { name: "Убрать" })).toHaveCount(0);
});

test("менеджер убирает запись из ленты", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await addEntry(page, { tag: "Списание", note: "Разбит бокал" });
  const entry = page.locator("article").filter({ hasText: "Разбит бокал" });
  await entry.getByRole("button", { name: "Убрать" }).click();

  await expect(
    page.locator("article").filter({ hasText: "Разбит бокал" }),
  ).toHaveCount(0);
});

test("менеджер копирует отчёт смены в формате группы", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInAndWait(page, /Данияр/, PIN.manager);

  await page.getByLabel("По броням").fill("24");
  await page.getByLabel("Без брони").fill("11");
  await page.getByLabel("Без брони").blur();
  await expect(page.getByText("Сохранено")).toBeVisible();

  await page.getByRole("button", { name: "Скопировать отчёт смены" }).click();
  await expect(page.getByRole("button", { name: "Отчёт скопирован" })).toBeVisible();

  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toMatch(/^Отчет \d{2}\.\d{2}$/m);
  expect(report).toContain("По брони - 24");
  expect(report).toContain("Без брони - 11");
  expect(report).toContain("Айгерим");
  expect(report).toContain("Данияр");
});

test("официанту отчёт недоступен", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  await expect(
    page.getByRole("button", { name: "Скопировать отчёт смены" }),
  ).toHaveCount(0);
});

test("официанту закрыт раздел сотрудников", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await expect(page.getByRole("link", { name: "Сотрудники" })).toHaveCount(0);

  await page.goto("/staff");
  await expect(page.getByRole("heading", { name: "Доступа нет" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Новый сотрудник" })).toHaveCount(0);
});

test("админ меняет роль, сбрасывает PIN и отключает сотрудника", async ({
  page,
}) => {
  await signInAndWait(page, /Админ/, PIN.admin);
  await page.getByRole("link", { name: "Сотрудники" }).click();

  const row = section(page, "Сотрудники")
    .locator("article")
    .filter({ hasText: "Айгерим" });
  await expect(row).toBeVisible();
  // Возврата в ленту отдельной ссылкой больше нет — для этого есть меню.
  await expect(page.getByRole("link", { name: "← К ленте" })).toHaveCount(0);

  await row.getByLabel(/Роль Айгерим/).selectOption("manager");
  await expect(page.getByText("Айгерим: роль изменена")).toBeVisible();

  await row.getByRole("button", { name: "Сбросить PIN" }).click();
  await row.getByLabel(/Новый PIN/).fill("654321");
  await row.getByRole("button", { name: "Выдать" }).click();
  await expect(page.getByText("Айгерим: новый PIN выдан")).toBeVisible();

  await row.getByRole("button", { name: "Отключить" }).click();
  await expect(page.getByText("Айгерим: отключён")).toBeVisible();

  await expectNoSideScroll(page, "сотрудники");
});

test("отключённый сотрудник не входит и теряет текущую сессию", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  // Заводим отдельного сотрудника, чтобы не зависеть от других проверок.
  await signInAndWait(page, /Админ/, PIN.admin);
  await page.getByRole("link", { name: "Сотрудники" }).click();
  await page.locator("input[name=name]").fill("Нурлан");
  await page.selectOption("select[name=role]", "waiter");
  await page.locator("input[name=pin]").fill("222333");
  await page.getByRole("button", { name: "Добавить" }).click();
  await expect(page.getByText("Нурлан добавлен")).toBeVisible();

  // Нурлан заходит в своём окне.
  const his = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const hisPage = await his.newPage();
  await signInAndWait(hisPage, /Нурлан/, "222333");

  // Админ его отключает.
  await page.reload();
  const row = section(page, "Сотрудники")
    .locator("article")
    .filter({ hasText: "Нурлан" });
  await row.getByRole("button", { name: "Отключить" }).click();
  await expect(page.getByText("Нурлан: отключён")).toBeVisible();

  // Открытая сессия перестаёт работать сразу.
  await hisPage.reload();
  await expect(hisPage.getByText("Сессия закрыта")).toBeVisible();
  await expect(hisPage.getByRole("button", { name: ADD })).toHaveCount(0);
  // И войти заново отключённый уже не может: его нет в списке.
  await expect(hisPage.getByRole("button", { name: /Нурлан/ })).toHaveCount(0);

  await his.close();
  await context.close();
});

test("пять неверных PIN закрывают вход на пятнадцать минут", async ({ page }) => {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await signIn(page, /Замок/, "000000");
    await expect(loginAlert(page, /Замок/)).toHaveText("Неверный PIN");
  }

  await signIn(page, /Замок/, "000000");
  await expect(loginAlert(page, /Замок/)).toContainText("Вход закрыт на 15");

  await signIn(page, /Замок/, PIN.lockout);
  await expect(loginAlert(page, /Замок/)).toContainText("Вход закрыт");
  await expect(page).toHaveURL(/\/login$/);
});

test("на 390 px одна нижняя панель и нет горизонтальной прокрутки", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByText("Выберите себя")).toBeVisible();
  await expectNoSideScroll(page, "вход");

  await page.getByRole("button", { name: /Данияр/ }).click();
  for (const digit of PIN.manager) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
  await expect(page.getByRole("button", { name: ADD })).toBeVisible();
  await expectNoSideScroll(page, "лента");

  // Нижняя панель ровно одна: навигация. Кнопка записи плавает над ней.
  await expect(page.getByRole("navigation", { name: "Разделы" })).toHaveCount(1);
  const barHeight = await page
    .getByRole("navigation", { name: "Разделы" })
    .evaluate((node) => node.getBoundingClientRect().height);
  expect(barHeight).toBeLessThan(80);

  // Полоса прокрутки у фильтров скрыта, но жест остаётся.
  const filters = page.getByRole("navigation", { name: "Фильтры ленты" });
  const hidden = await filters
    .locator("ul")
    .evaluate((node: HTMLElement) => ({
      scrollable: node.scrollWidth > node.clientWidth,
      barless: node.offsetHeight - node.clientHeight === 0,
    }));
  expect(hidden.barless, "видна полоса прокрутки у фильтров").toBe(true);

  await page.getByRole("link", { name: "Правила" }).click();
  await expect(page.getByRole("heading", { name: "Правила смены" })).toBeVisible();
  // На Правилах кнопки записи быть не должно.
  await expect(page.getByRole("button", { name: ADD })).toHaveCount(0);
  await expectNoSideScroll(page, "правила");

  await page.getByRole("link", { name: "Задачи" }).click();
  await expectNoSideScroll(page, "задачи");
});

test("длинный текст без пробелов не растягивает страницу", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await addEntry(page, {
    tag: "Оборудование",
    note: `Сломался ${"Ы".repeat(120)}`,
    needsAction: false,
  });
  await expect(
    page.locator("article").filter({ hasText: "Сломался" }).first(),
  ).toBeVisible();

  await expectNoSideScroll(page, "лента с длинным словом");
});

test("несуществующий раздел показывает понятную страницу", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await page.goto("/nope");
  await expect(
    page.getByRole("heading", { name: "Страница не найдена" }),
  ).toBeVisible();
  await expectNoSideScroll(page, "страница не найдена");
});

test("приложение ставится на экран телефона", async ({ page }) => {
  const response = await page.goto("/manifest.webmanifest");
  expect(response?.status()).toBe(200);

  const manifest = JSON.parse(await page.locator("body").innerText());
  expect(manifest.short_name).toBe("КÖК");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toContain(
    "512x512",
  );

  const icon = await page.goto("/icon-512.png");
  expect(icon?.status()).toBe(200);
});
