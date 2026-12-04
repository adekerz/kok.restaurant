import { expect, test, type Page } from "@playwright/test";

/** PIN тестовых учёток из драйвера в памяти. */
const PIN = {
  waiter: "111111",
  manager: "222222",
  admin: "333333",
  lockout: "444444",
} as const;

async function signIn(page: Page, name: RegExp, pin: string) {
  await page.goto("/login");
  await page.getByRole("button", { name }).click();
  for (const digit of pin) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
}

/**
 * Сообщение об ошибке именно экрана входа: role="alert" есть и у
 * анонсера маршрутов Next, он бы совпал тоже.
 */
function loginAlert(page: Page, name: RegExp) {
  return page.getByRole("region", { name }).getByRole("alert");
}

async function signInAndWait(page: Page, name: RegExp, pin: string) {
  await signIn(page, name, pin);
  await expect(
    page.getByRole("button", { name: "+ Запись в логбук" }),
  ).toBeVisible();
}

/** Раздел текущей страницы: Next держит в DOM скрытое дерево прошлого маршрута. */
function section(page: Page, heading: string) {
  return page
    .locator("main")
    .filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
}

/** Выход из приложения кнопкой: обработчик принимает только POST. */
async function signOut(page: Page) {
  await page.getByRole("button", { name: "Выйти" }).click();
  await page.getByRole("button", { name: /Выберите себя|Айгерим/ }).first().waitFor();
}

/** Страница не должна ехать вбок: это основной способ сломать телефон. */
async function expectNoSideScroll(page: Page, where: string) {
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(sizes.scrollWidth, `горизонтальная прокрутка на экране «${where}»`).toBeLessThanOrEqual(
    sizes.clientWidth,
  );
}

test("официант входит по PIN и видит свою запись в ленте", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("button", { name: "+ Запись в логбук" }).click();
  await page.locator("dialog").getByRole("button", { name: "Сервис" }).click();
  await page
    .locator("textarea[name=note]")
    .fill("Долгая подача горячего, гость ждал сорок минут");
  await page.selectOption("select[name=tableCode]", "110");
  await page.locator("input[name=needsAction]").check();
  await page.getByRole("button", { name: "Сохранить" }).click();

  const entry = page.locator("article").filter({ hasText: "Долгая подача" });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText("Стол 110");
  await expect(entry).toContainText("Айгерим");
  await expect(entry).toContainText("Требует действий");

  // Запись попала в текущую смену, значит шапка её посчитала.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("фильтр «Требует действий» оставляет только помеченные записи", async ({
  page,
}) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("button", { name: "+ Запись в логбук" }).click();
  await page.locator("dialog").getByRole("button", { name: "Гости" }).click();
  await page.locator("textarea[name=note]").fill("Гости попросили плед");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.locator("article").filter({ hasText: "плед" })).toBeVisible();

  await page.getByRole("button", { name: /Требует действий/ }).click();
  await expect(page.locator("article").filter({ hasText: "плед" })).toHaveCount(0);
  await expect(
    page.locator("article").filter({ hasText: "Долгая подача" }),
  ).toBeVisible();
});

test("длинный текст без пробелов не растягивает страницу", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("button", { name: "+ Запись в логбук" }).click();
  await page.locator("dialog").getByRole("button", { name: "Оборудование" }).click();
  await page
    .locator("textarea[name=note]")
    .fill(`Сломался ${"Ы".repeat(120)}`);
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.locator("article").filter({ hasText: "Сломался" })).toBeVisible();

  await expectNoSideScroll(page, "лента с длинным словом");
});

test("на 390 px нет горизонтальной прокрутки", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Выберите себя")).toBeVisible();
  await expectNoSideScroll(page, "вход");

  await page.getByRole("button", { name: /Айгерим/ }).click();
  await expect(page.getByRole("button", { name: "1", exact: true })).toBeVisible();
  await expectNoSideScroll(page, "ввод PIN");

  for (const digit of PIN.waiter) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
  await expect(
    page.getByRole("button", { name: "+ Запись в логбук" }),
  ).toBeVisible();
  await expectNoSideScroll(page, "лента");

  await page.getByRole("button", { name: "+ Запись в логбук" }).click();
  await expect(page.getByRole("heading", { name: "Запись в логбук" })).toBeVisible();
  await expectNoSideScroll(page, "форма записи");
});

test("официанту закрыт экран сотрудников", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  // Ссылки в шапке нет…
  await expect(page.getByRole("link", { name: /Сотрудники/ })).toHaveCount(0);

  // …и прямой переход тоже не пускает.
  await page.goto("/staff");
  await expect(page.getByRole("heading", { name: "Доступа нет" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Новый сотрудник" })).toHaveCount(0);
  await expectNoSideScroll(page, "отказ в доступе");
});

test("администратор заводит сотрудника", async ({ page }) => {
  await signInAndWait(page, /Админ/, PIN.admin);

  await page.getByRole("link", { name: /Сотрудники/ }).click();
  await expect(page.getByRole("heading", { name: "Новый сотрудник" })).toBeVisible();
  await expectNoSideScroll(page, "сотрудники");

  await page.locator("input[name=name]").fill("Нурлан");
  await page.selectOption("select[name=role]", "waiter");
  await page.locator("input[name=pin]").fill("654321");
  await page.getByRole("button", { name: "Добавить" }).click();

  await expect(page.getByText("Нурлан добавлен")).toBeVisible();
});

test("пять неверных PIN закрывают вход на пятнадцать минут", async ({ page }) => {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await signIn(page, /Замок/, "000000");
    await expect(loginAlert(page, /Замок/)).toHaveText("Неверный PIN");
  }

  await signIn(page, /Замок/, "000000");
  await expect(loginAlert(page, /Замок/)).toContainText("Вход закрыт на 15");

  // Теперь не пускает даже с верным PIN.
  await signIn(page, /Замок/, PIN.lockout);
  await expect(loginAlert(page, /Замок/)).toContainText("Вход закрыт");
  await expect(page).toHaveURL(/\/login$/);
});

test("несуществующий раздел показывает понятную страницу", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.goto("/nope");
  await expect(
    page.getByRole("heading", { name: "Страница не найдена" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "К ленте смены" })).toBeVisible();
  await expectNoSideScroll(page, "страница не найдена");
});

test("запись с флагом становится задачей, менеджер её закрывает", async ({
  page,
}) => {
  await signInAndWait(page, /Данияр/, PIN.manager);

  await page.getByRole("button", { name: "+ Запись в логбук" }).click();
  await page.locator("dialog").getByRole("button", { name: "Блюдо" }).click();
  await page
    .locator("textarea[name=note]")
    .fill("Волос в салате, блюдо сняли и переделали");
  // «Блюдо» ведёт к задачам, поэтому флаг проставляется сам.
  await expect(page.locator("input[name=needsAction]")).toBeChecked();
  await page.getByRole("button", { name: "Сохранить" }).click();

  await page.getByRole("link", { name: "Задачи" }).click();
  const task = section(page, "Задачи")
    .locator("article")
    .filter({ hasText: "Волос в салате" });
  await expect(task).toBeVisible();
  await expect(task).toContainText("сегодня");

  await task.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText(/Сделано · \d+/)).toBeVisible();
  await expectNoSideScroll(page, "задачи");
});

test("официант видит задачи, но не может их менять", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("link", { name: "Задачи" }).click();
  await expect(page.getByRole("heading", { name: "Задачи" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Готово" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "В работу" })).toHaveCount(0);
});

test("счётчики смены — поля для менеджера и текст для официанта", async ({
  page,
}) => {
  await signInAndWait(page, /Данияр/, PIN.manager);
  const booked = page.getByLabel("По броням");
  await expect(booked).toBeVisible();
  await booked.fill("24");
  await booked.blur();
  await expect(page.getByText("Сохранено")).toBeVisible();

  await signOut(page);
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  // Официанту счётчики видны, но правит их только менеджер.
  await expect(page.getByLabel("По броням")).toHaveCount(0);
  await expect(page.getByText("По броням").first()).toBeVisible();
});

test("правила открываются и помещаются в экран", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("link", { name: "Правила" }).click();
  await expect(page.getByRole("heading", { name: "Правила смены" })).toBeVisible();
  await expect(page.getByText("Сутки логбука начинаются в 05:00")).toBeVisible();
  await expectNoSideScroll(page, "правила");
});

test("без тега запись не отправить", async ({ page }) => {
  await signInAndWait(page, /Айгерим/, PIN.waiter);

  await page.getByRole("button", { name: "+ Запись в логбук" }).click();
  await page.locator("textarea[name=note]").fill("Текст без тега");

  const submit = page.locator("dialog").getByRole("button", {
    name: "Выберите тег",
  });
  await expect(submit).toBeDisabled();
});
