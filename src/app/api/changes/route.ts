import { NextResponse } from "next/server";

import { data } from "@/lib/data";
import { readSession } from "@/lib/auth/session";

/**
 * Метка изменений для живого обновления.
 *
 * Клиент спрашивает её раз в 20 секунд и при возврате на вкладку; если
 * строка сдвинулась, он перезагружает данные экрана. Ответ — одна короткая
 * строка без содержимого записей, поэтому опрос почти ничего не стоит.
 *
 * Сессия сверяется с базой, как и на страницах: отключённый сотрудник
 * получает 401 и уходит на экран входа при следующей перезагрузке.
 */
export async function GET() {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const driver = data();
  const staff = await driver.findStaff(session.id);
  if (!staff) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const stamp = await driver.changeStamp();
  return NextResponse.json(
    { stamp },
    { headers: { "Cache-Control": "no-store" } },
  );
}
