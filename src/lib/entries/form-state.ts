/**
 * Состояние формы записи.
 *
 * Лежит отдельно от server action: файл с "use server" может экспортировать
 * только асинхронные функции, объект начального состояния туда не положить.
 */
export type EntryFormState = {
  ok: boolean;
  error: string | null;
};

export const initialEntryFormState: EntryFormState = { ok: false, error: null };
