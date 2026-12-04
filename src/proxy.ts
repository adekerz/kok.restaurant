import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/auth/cookie";

/**
 * Быстрый разворот по наличию cookie, чтобы гость не видел каркас приложения,
 * а вошедший не попадал на экран входа. Это оптимистичная проверка: подпись
 * токена и права проверяются на странице и в обработчиках.
 */
export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has(SESSION_COOKIE);
  const onLoginPage = request.nextUrl.pathname === "/login";

  if (!signedIn && !onLoginPage) {
    const target = new URL("/login", request.url);
    return NextResponse.redirect(target);
  }

  // Сессия могла протухнуть: сотрудника отключили или удалили. Тогда
  // страница сама привела сюда с пометкой, и отбрасывать назад нельзя —
  // получилось бы кольцо редиректов.
  const expired = request.nextUrl.searchParams.has("expired");
  if (signedIn && onLoginPage && !expired) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Статика и обработчики входа проходят мимо: они проверяют доступ сами.
  // Манифест и иконки обязаны открываться без сессии, иначе телефон
  // не сможет поставить приложение на экран.
  matcher: [
    "/((?!api|_next/static|_next/image|manifest.webmanifest|.*\\.(?:svg|png|ico)).*)",
  ],
};
