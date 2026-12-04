import { defineConfig } from "@playwright/test";

const PORT = 3101;
const BASE_URL = `http://127.0.0.1:${PORT}`;

/**
 * Прогон идёт против боевой сборки, но с драйвером данных в памяти:
 * проверяем вёрстку и сценарии, не трогая базу ресторана.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    // Телефон официанта: ширина, на которой верстался интерфейс.
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: "ru-RU",
    timezoneId: "Asia/Almaty",
  },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      KOK_DATA_DRIVER: "fake",
      SESSION_SECRET: "e2e-only-secret-RlN0dVZ3WHlaMDEyMzQ1Njc4OWFiY2Q",
    },
  },
});
