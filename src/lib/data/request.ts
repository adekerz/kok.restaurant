import "server-only";

import { connection } from "next/server";

import { data } from ".";
import type { DataDriver } from "./types";

/**
 * Доступ к данным из серверного компонента.
 *
 * connection() останавливает пререндер: лента смены и список сотрудников
 * обязаны читаться в момент запроса, иначе Next зафиксировал бы их в
 * статической оболочке на этапе сборки.
 */
export async function requestData(): Promise<DataDriver> {
  await connection();
  return data();
}
