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

  if (signedIn && onLoginPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Статика и обработчики входа проходят мимо: они проверяют доступ сами.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg).*)"],
};
