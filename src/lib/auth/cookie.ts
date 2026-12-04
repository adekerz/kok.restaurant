/**
 * Имя cookie сессии вынесено отдельно без server-only: его читает proxy.ts,
 * который выполняется до рендера и не должен тянуть за собой серверные модули.
 */
export const SESSION_COOKIE = "kok_session";
