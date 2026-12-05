"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Как часто спрашивать сервер. Требование — обновление не дольше 30 с. */
export const POLL_MS = 20_000;

/**
 * Живое обновление без перезагрузки страницы.
 *
 * Раз в 20 секунд, пока вкладка видна, спрашиваем у сервера метку
 * изменений; когда она сдвинулась — router.refresh() перерисовывает
 * серверные компоненты, сохраняя открытую форму, фильтры и прокрутку.
 * При возврате на вкладку проверяем сразу: телефон в кармане не опрашивает.
 *
 * Почему не Supabase Realtime: политик RLS для клиента нет и не будет,
 * а подписка из браузера требует либо публичного канала, либо Supabase
 * Auth. Опрос идёт через наш сервер и ту же сессию, что и всё остальное.
 */
export function LiveRefresh() {
  const router = useRouter();
  const stamp = useRef<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    async function check() {
      if (busy.current || document.visibilityState !== "visible") return;
      busy.current = true;
      try {
        const response = await fetch("/api/changes", { cache: "no-store" });
        if (response.status === 401) {
          // Сессию закрыли: страница сама отправит на вход.
          router.refresh();
          return;
        }
        if (!response.ok) return;
        const { stamp: next } = (await response.json()) as { stamp: string };
        if (stamp.current !== null && stamp.current !== next) router.refresh();
        stamp.current = next;
      } catch {
        // Сеть пропала на секунду — проверим в следующий раз.
      } finally {
        busy.current = false;
      }
    }

    function onVisible() {
      if (document.visibilityState === "visible") void check();
    }

    void check();
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router]);

  return null;
}
