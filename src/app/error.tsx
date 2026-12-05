"use client";

import { Wordmark } from "@/components/wordmark";

/**
 * Состояние ошибки вместо стандартной страницы Next.
 *
 * Сообщение намеренно без подробностей: экран видят официанты в зале, а не
 * разработчик. Чаще всего причина — не настроенное окружение на сервере,
 * поэтому подсказка ведёт к менеджеру, а не к консоли.
 */
export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-5 px-4 text-center">
      <Wordmark className="text-primary" width={96} />

      <div className="flex flex-col gap-2">
        <h1 className="text-base font-semibold">Логбук не отвечает</h1>
        <p className="text-sm text-ink-muted">
          Попробуйте ещё раз. Если не помогло, скажите менеджеру смены —
          записи пока придётся вести по-старому.
        </p>
      </div>

      <button
        type="button"
        onClick={reset}
        className="min-h-13 w-full rounded-lg bg-primary px-4 text-base font-medium text-on-primary transition-opacity active:opacity-85"
      >
        Повторить
      </button>
    </main>
  );
}
