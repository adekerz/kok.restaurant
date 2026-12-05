import Link from "next/link";

import { Wordmark } from "@/components/wordmark";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-5 px-4 text-center">
      <Wordmark className="text-primary" width={96} />

      <div className="flex flex-col gap-2">
        <h1 className="text-base font-semibold">Страница не найдена</h1>
        <p className="text-sm text-ink-muted">
          Такого раздела в логбуке нет.
        </p>
      </div>

      <Link
        href="/"
        className="flex min-h-13 w-full items-center justify-center rounded-lg bg-primary px-4 text-base font-medium text-on-primary transition-opacity active:opacity-85"
      >
        К ленте смены
      </Link>
    </main>
  );
}
