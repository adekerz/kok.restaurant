import { expect, test } from "@playwright/test";

import {
  PIN,
  addEntry,
  expectNoSideScroll,
  loginAlert,
  openComposer,
  section,
  signIn,
  signInAndWait,
} from "./helpers";

test("официант пишет запись с несколькими тегами — флаг независим от тегов", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  await page.goto("/logbook");

  await addEntry(page, {
    table: "110",
    tags: ["Жалоба", "Долгая подача"],
    note: "Долгая подача горячего, гость ждал сорок минут",
    needsAction: true,
  });
  await addEntry(page, {
    table: "107",
    tags: ["Блюдо", "Жалоба"],
    note: "Гость вернул стейк — пережарен",
  });

  const flagged = page.locator("article").filter({ hasText: "Долгая подача горячего" });
  await expect(flagged).toContainText("Стол 110");
  await expect(flagged).toContainText("Жалоба");
  await expect(flagged).toContainText("Долгая подача");
  await expect(flagged).toContainText("Требует действий");

  // «Блюдо» и «Жалоба» без флага задачу не заводят.
  const plain = page.locator("article").filter({ hasText: "Гость вернул стейк" });
  await expect(plain).toContainText("Блюдо");
  await expect(plain).not.toContainText("Требует действий");
});

test("запись по столу — три касания плюс текст, и сразу следующий стол", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  await page.goto("/logbook");
  const sheet = await openComposer(page);

  // Касание 1 — стол, касание 2 — тег, текст, касание 3 — сохранить.
  await sheet.getByRole("button", { name: "Стол 115", exact: true }).click();
  await sheet.getByRole("button", { name: "ДР", exact: true }).click();
  await sheet.locator("textarea[name=note]").fill("Именинник за 115, вынесли свечу");
  await sheet.getByRole("button", { name: "Сохранить и следующий стол" }).click();

  // Форма осталась открытой и сброшена под следующий стол.
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("status")).toContainText("Стол 115 записан");
  await expect(sheet.locator("textarea[name=note]")).toHaveValue("");
  await expect(sheet.getByRole("button", { name: "Стол 115", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // Последний использованный тег — первым в списке.
  const firstTag = sheet.locator("fieldset").nth(1).getByRole("button").first();
  await expect(firstTag).toHaveText("ДР");

  await sheet.getByRole("button", { name: "Стол 116", exact: true }).click();
  await sheet.getByRole("button", { name: "Похвала", exact: true }).click();
  await sheet.locator("textarea[name=note]").fill("Гости 116 хвалили десерт");
  await sheet.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(sheet).toBeHidden();

  await expect(page.locator("article").filter({ hasText: "Именинник за 115" })).toContainText("Стол 115");
  await expect(page.locator("article").filter({ hasText: "хвалили десерт" })).toContainText("Стол 116");
});

test("без тега запись не отправить", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  const sheet = await openComposer(page);
  await sheet.locator("textarea[name=note]").fill("Текст без тега");
  await expect(sheet.getByRole("button", { name: "Выберите тег" })).toBeDisabled();
});

test("лента, задачи и главная показывают одно число открытых задач", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/logbook");

  await addEntry(page, {
    tags: ["Оборудование/температура"],
    note: "Не морозит холодильник в баре",
    needsAction: true,
  });
  // Сверяем подтверждённые сервером числа, а не оптимистичный предпросмотр.
  await expect(page.locator("article").filter({ hasText: "Не морозит холодильник" })).toBeVisible();
  await page.reload();

  const chip = page.getByRole("button", { name: /^Требует действий/ });
  await expect(chip).toBeVisible();
  const inFeed = Number((await chip.innerText()).match(/(\d+)\s*$/)?.[1]);
  expect(inFeed).toBeGreaterThan(0);

  // В фильтре видны и записи смены, и задачи, перенесённые со вчера.
  await chip.click();
  const shown =
    (await page.getByRole("list", { name: "Записи смены" }).locator("> li").count()) +
    (await page.getByRole("heading", { name: /Из прошлых смен/ }).count() > 0
      ? Number(
          (await page.getByRole("heading", { name: /Из прошлых смен/ }).innerText()).match(/(\d+)$/)?.[1],
        )
      : 0);
  expect(shown, "фильтр показывает не то число, что на чипе").toBe(inFeed);

  await page.goto("/tasks");
  await expect(section(page, "Задачи").getByRole("heading", { name: "Задачи" })).toBeVisible();
  const inTab = await section(page, "Задачи").locator("ol > li").count();
  expect(inTab, "лента и вкладка расходятся").toBe(inFeed);

  await page.goto("/");
  await expect(page.getByRole("link", { name: /Открытые задачи/ })).toContainText(String(inFeed));
});

test("закрытая задача перестаёт подсвечивать запись и подписывается именем", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await page.goto("/tasks");
  const task = section(page, "Задачи")
    .locator("article")
    .filter({ hasText: "Не морозит холодильник" });
  await task.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText(/Сделано · \d+/)).toBeVisible();

  await page.goto("/logbook");
  const entry = page.locator("article").filter({ hasText: "Не морозит холодильник" }).first();
  await expect(entry).toContainText("Решено · Данияр");
  await expect(entry).not.toContainText("Требует действий");
});

test("фильтры: несколько тегов, стол, автор и поиск", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/logbook");
  await addEntry(page, { table: "201", tags: ["Кальян"], note: "Кальян горчит, заменили чашу" });
  await addEntry(page, { table: "VIP 2", tags: ["VIP"], note: "VIP 2 просили тише музыку" });

  const filters = page.getByRole("region", { name: "Фильтры ленты" });
  const feed = page.getByRole("list", { name: "Записи смены" });

  await filters.getByRole("button", { name: /^Кальян/ }).click();
  await filters.getByRole("button", { name: /^VIP/ }).click();
  await expect(feed.locator("> li")).toHaveCount(2);

  await filters.getByRole("combobox").first().selectOption("201");
  await expect(feed.locator("> li")).toHaveCount(1);
  await expect(feed).toContainText("Кальян горчит");

  await filters.getByRole("button", { name: "Сбросить" }).click();
  await filters.getByRole("searchbox").fill("музыку");
  await expect(feed.locator("> li")).toHaveCount(1);
  await expect(feed).toContainText("VIP 2");

  await filters.getByRole("searchbox").fill("");
  await filters.getByRole("combobox").nth(1).selectOption({ label: "Данияр" });
  await expect(feed).not.toContainText("Айгерим");

  // Поиск из шапки ведёт в ленту с тем же запросом.
  await page.goto("/");
  await page.getByRole("button", { name: "Поиск", exact: true }).click();
  await page.getByRole("searchbox", { name: "Поиск по логбуку" }).fill("чашу");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/logbook\?q=/);
  await expect(page.getByRole("list", { name: "Записи смены" }).locator("> li")).toHaveCount(1);
});

test("автор правит свою запись, официант чужую не удаляет", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  await page.goto("/logbook");

  await addEntry(page, { tags: ["Пожелание гостя"], note: "Гость просил плет" });
  const entry = page.locator("article").filter({ hasText: "Гость просил" });

  await entry.getByRole("button", { name: "Исправить" }).click();
  const sheet = page.locator("dialog[open]");
  await expect(sheet.getByRole("heading", { name: "Исправить запись" })).toBeVisible();
  await sheet.locator("textarea[name=note]").fill("Гость просил плед");
  await sheet.getByRole("button", { name: "Сохранить", exact: true }).click();

  await expect(page.locator("article").filter({ hasText: "Гость просил плед" })).toBeVisible();
  // Официанту удаление недоступно даже на своей записи.
  await expect(page.getByRole("button", { name: "Убрать" })).toHaveCount(0);
});

test("менеджер убирает запись из ленты", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/logbook");
  await addEntry(page, { tags: ["Списание"], note: "Разбит бокал" });
  await page.locator("article").filter({ hasText: "Разбит бокал" }).getByRole("button", { name: "Убрать" }).click();
  await expect(page.locator("article").filter({ hasText: "Разбит бокал" })).toHaveCount(0);
});

test("объявление: без стола и тегов, «Ознакомлен» и список прочитавших", async ({ browser }) => {
  const managerContext = await browser.newContext();
  const manager = await managerContext.newPage();
  await signInAndWait(manager, /Данияр/, PIN.manager);
  await manager.goto("/announcements");

  await manager.getByRole("button", { name: "Объявление", exact: true }).click();
  const sheet = manager.locator("dialog[open]");
  await expect(sheet.getByRole("button", { name: /^Стол / })).toHaveCount(0);
  await expect(sheet.locator("input[name=needsAction]")).toHaveCount(0);
  await sheet.locator("textarea[name=note]").fill("Дегустация нового меню в четверг в 12:15");
  await sheet.locator("input[name=pinned]").check();
  await sheet.getByRole("button", { name: "Сохранить", exact: true }).click();

  const card = manager.locator("article").filter({ hasText: "Дегустация нового меню" });
  await expect(card).toContainText("закреплено");
  await card.getByText(/Прочитали \d+ из \d+/).click();
  await expect(card).toContainText("Не прочитали");
  await expect(card.getByText("Айгерим")).toBeVisible();

  const waiterContext = await browser.newContext();
  const waiter = await waiterContext.newPage();
  await signInAndWait(waiter, /Айгерим/, PIN.waiter);
  // Непрочитанное объявление — в «Передаче смены» на главной.
  const handover = waiter.getByRole("region", { name: "Передача смены" });
  await expect(handover).toContainText("Дегустация нового меню");
  await waiter.goto("/announcements");
  const waiterCard = waiter.locator("article").filter({ hasText: "Дегустация нового меню" });
  await waiterCard.getByRole("button", { name: "Ознакомлен" }).click();
  await expect(waiterCard.getByRole("button", { name: "Ознакомлен" })).toHaveCount(0);
  // Официант не закрепляет и не видит, кто прочитал.
  await expect(waiterCard.getByRole("button", { name: /Открепить|Закрепить/ })).toHaveCount(0);
  await expect(waiterCard.getByText(/Прочитали/)).toHaveCount(0);

  await manager.reload();
  const updated = manager.locator("article").filter({ hasText: "Дегустация нового меню" });
  await updated.getByText(/Прочитали \d+ из \d+/).click();
  await expect(updated.getByText(/Прочитали · 1/)).toBeVisible();

  await waiterContext.close();
  await managerContext.close();
});

test("передача смены: открытые задачи, ключевое прошлой смены", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  const handover = page.getByRole("region", { name: "Передача смены" });
  await expect(handover).toBeVisible();
  // Из вчерашней смены драйвера в памяти: холод в лаундже, жалоба, VIP.
  await expect(handover).toContainText("В лаундже холодно");
  await expect(handover).toContainText("Горячее ждали 40 минут");
  await expect(handover).toContainText("VIP 1");
  await expect(handover).toContainText(/\d+ смен/);
});

test("живое обновление: вторая сессия видит запись без перезагрузки", async ({ browser }) => {
  test.setTimeout(90_000);
  const writerContext = await browser.newContext();
  const writer = await writerContext.newPage();
  await signInAndWait(writer, /Данияр/, PIN.manager);
  await writer.goto("/logbook");

  const readerContext = await browser.newContext();
  const reader = await readerContext.newPage();
  await signInAndWait(reader, /Айгерим/, PIN.waiter);
  await reader.goto("/logbook");
  await expect(reader.getByRole("heading", { name: "Логбук смены" })).toBeVisible();

  const note = `Живая запись ${Date.now()}`;
  await addEntry(writer, { table: "120", tags: ["Сервис"], note, needsAction: true });

  // Без reload: не дольше 30 секунд (опрос раз в 20).
  const started = Date.now();
  await expect(reader.locator("article").filter({ hasText: note })).toBeVisible({ timeout: 30_000 });
  const lag = Date.now() - started;
  console.log(`запись пришла во вторую сессию через ${(lag / 1000).toFixed(1)} с`);

  // Задача той же записи обновляется у второй сессии тоже.
  await writer.goto("/tasks");
  await section(writer, "Задачи").locator("article").filter({ hasText: note }).getByRole("button", { name: "Готово" }).click();
  await expect(reader.locator("article").filter({ hasText: note })).toContainText("Решено · Данияр", {
    timeout: 30_000,
  });

  await readerContext.close();
  await writerContext.close();
});

test("менеджер копирует отчёт смены в формате группы", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/logbook");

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
  expect(report).toMatch(/^Айгерим$/m);
  expect(report).toContain("Стол 110 — Долгая подача горячего, гость ждал сорок минут (Жалоба, Долгая подача)");
});

test("официанту недоступны отчёт, сотрудники и теги", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);
  await page.goto("/logbook");
  await expect(page.getByRole("button", { name: "Скопировать отчёт смены" })).toHaveCount(0);

  await page.getByRole("button", { name: "Ещё" }).click();
  const menu = page.locator("dialog[open]");
  await expect(menu.getByRole("link", { name: "Правила" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Сотрудники" })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: "Теги" })).toHaveCount(0);
  // Модулей из roadmap в меню нет.
  await expect(menu.getByRole("link", { name: /База знаний|Чек-листы|График/ })).toHaveCount(0);

  await page.goto("/staff");
  await expect(page.getByRole("heading", { name: "Доступа нет" })).toBeVisible();
  await page.goto("/settings/tags");
  await expect(page.getByRole("heading", { name: "Доступа нет" })).toBeVisible();
});

test("админ ведёт справочник тегов: добавляет, переименовывает, выключает", async ({ page }) => {
  await signInAndWait(page, /Админ/, PIN.admin);
  await page.goto("/settings/tags");

  await page.getByLabel("Новый тег").fill("Детское меню");
  await page.getByRole("button", { name: "Добавить" }).click();
  await expect(page.getByText("Тег «Детское меню» добавлен")).toBeVisible();

  const row = page.locator("li").filter({ has: page.getByLabel("Название тега Детское меню") });
  await row.getByLabel("Название тега Детское меню").fill("Дети");
  await row.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Тег переименован в «Дети»")).toBeVisible();

  const renamed = page.locator("li").filter({ has: page.getByLabel("Название тега Дети") });
  await renamed.getByRole("button", { name: "Выключить" }).click();
  await expect(page.getByText("«Дети» выключен")).toBeVisible();

  // Выключенный тег в форме не предлагается.
  await page.goto("/logbook");
  const sheet = await openComposer(page);
  await expect(sheet.getByRole("button", { name: "Дети", exact: true })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "Кальян", exact: true })).toBeVisible();
});

test("админ меняет роль, сбрасывает PIN и отключает сотрудника", async ({ page }) => {
  await signInAndWait(page, /Админ/, PIN.admin);
  await page.goto("/staff");

  const row = section(page, "Сотрудники").locator("article").filter({ hasText: "Айгерим" });
  await expect(row).toBeVisible();
  // Роли-задел доступны в выборе.
  await expect(row.getByLabel(/Роль Айгерим/).locator("option")).toHaveText([
    "Официант",
    "Бармен",
    "Повар",
    "Хостес",
    "Менеджер",
    "Администратор",
  ]);

  await row.getByLabel(/Роль Айгерим/).selectOption("bartender");
  await expect(page.getByText("Айгерим: роль изменена")).toBeVisible();
  await row.getByLabel(/Роль Айгерим/).selectOption("waiter");
  await expect(page.getByText("Айгерим: роль изменена")).toBeVisible();

  await row.getByRole("button", { name: "Сбросить PIN" }).click();
  await row.getByLabel(/Новый PIN/).fill(PIN.waiter);
  await row.getByRole("button", { name: "Выдать" }).click();
  await expect(page.getByText("Айгерим: новый PIN выдан")).toBeVisible();

  await expectNoSideScroll(page, "сотрудники");
});

test("отключённый сотрудник не входит и теряет текущую сессию", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  await signInAndWait(page, /Админ/, PIN.admin);
  await page.goto("/staff");
  await page.locator("input[name=name]").fill("Нурлан");
  await page.selectOption("select[name=role]", "waiter");
  await page.locator("input[name=pin]").fill("222333");
  await page.getByRole("button", { name: "Добавить" }).click();
  await expect(page.getByText("Нурлан добавлен")).toBeVisible();

  const his = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const hisPage = await his.newPage();
  await signInAndWait(hisPage, /Нурлан/, "222333");

  await page.reload();
  const row = section(page, "Сотрудники").locator("article").filter({ hasText: "Нурлан" });
  await row.getByRole("button", { name: "Отключить" }).click();
  await expect(page.getByText("Нурлан: отключён")).toBeVisible();

  await hisPage.reload();
  await expect(hisPage.getByText("Сессия закрыта")).toBeVisible();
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

test("на 390 px одна нижняя панель, кнопка записи над ней, фильтры без полосы прокрутки", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/logbook");
  await expectNoSideScroll(page, "лента");

  const nav = page.getByRole("navigation", { name: "Разделы" });
  await expect(nav).toHaveCount(1);
  expect(await nav.evaluate((node) => node.getBoundingClientRect().height)).toBeLessThan(80);

  // Цели касания не меньше 44 px: нижнее меню, кнопка записи, чипы.
  for (const target of [
    nav.getByRole("link").first(),
    page.getByRole("button", { name: "Запись", exact: true }),
    page.getByRole("button", { name: /^Требует действий/ }),
  ]) {
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  const strip = page.getByRole("region", { name: "Фильтры ленты" }).locator("ul");
  expect(
    await strip.evaluate((node: HTMLElement) => node.offsetHeight - node.clientHeight),
    "видна полоса прокрутки у фильтров",
  ).toBe(0);

  await page.goto("/rules");
  await expect(page.getByRole("heading", { name: "Правила смены" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Запись", exact: true })).toHaveCount(0);
});

test("длинный текст без пробелов не растягивает страницу", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/logbook");
  await addEntry(page, { tags: ["Сервис"], note: `Сломался ${"Ы".repeat(120)}` });
  await expect(page.locator("article").filter({ hasText: "Сломался" }).first()).toBeVisible();
  await expectNoSideScroll(page, "лента с длинным словом");
});

test("несуществующий раздел показывает понятную страницу", async ({ page }) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  await page.goto("/nope");
  await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
  await expectNoSideScroll(page, "страница не найдена");
});

test("приложение ставится на экран телефона под именем KÖK", async ({ page }) => {
  const response = await page.goto("/manifest.webmanifest");
  expect(response?.status()).toBe(200);
  const manifest = JSON.parse(await page.locator("body").innerText());
  expect(manifest.short_name).toBe("KÖK");
  expect(manifest.display).toBe("standalone");
  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
  expect(sizes).toContain("512x512");
  expect(manifest.icons.some((icon: { purpose: string }) => icon.purpose === "maskable")).toBe(true);

  for (const path of ["/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png", "/icon.svg", "/favicon.ico"]) {
    expect((await page.goto(path))?.status(), path).toBe(200);
  }
});
