export type StaffFormState = {
  ok: boolean;
  error: string | null;
  /** Имя заведённого сотрудника — чтобы подтвердить действие в интерфейсе. */
  created: string | null;
};

export const initialStaffFormState: StaffFormState = {
  ok: false,
  error: null,
  created: null,
};
