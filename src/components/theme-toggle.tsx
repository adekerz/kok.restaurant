"use client";

type Theme = "light" | "dark";

function resolved(): Theme {
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "light" || explicit === "dark") return explicit;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/**
 * Переключатель темы без состояния React.
 *
 * Какая иконка видна, решает CSS по тем же правилам, что и палитра, поэтому
 * сервер и клиент рисуют одинаковую разметку, а эффект после гидратации не
 * нужен вовсе.
 */
export function ThemeToggle() {
  function toggle() {
    const next: Theme = resolved() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("kok-theme", next);
    } catch {
      // Приватный режим или запрет на данные сайта: тема просто не запомнится.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Переключить тему"
      className="flex size-11 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-sunken active:bg-surface-sunken"
    >
      <MoonIcon className="when-light" />
      <SunIcon className="when-dark" />
    </button>
  );
}

function MoonIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-5 ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SunIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-5 ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10 1.4 1.4m0-12.8-1.4 1.4m-10 10-1.4 1.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
