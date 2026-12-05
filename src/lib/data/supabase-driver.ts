import "server-only";

import { isRole, type Role } from "@/lib/auth/policy";
import { supabaseAdmin } from "@/lib/supabase/server";
import type {
  DataDriver,
  DiningTable,
  DiningTableZone,
  EntryEdit,
  EntryKind,
  EntryTagDef,
  FeedEntry,
  NewEntry,
  NewStaff,
  NewTask,
  Shift,
  StaffCredentials,
  StaffRecord,
  StaffSummary,
  Task,
  TaskStatus,
} from "./types";

const PHOTO_BUCKET = "entry-photos";
/** Ссылка живёт час: ленту столько не держат открытой. */
const PHOTO_URL_TTL = 60 * 60;

function asRole(value: string, staffId: string): Role {
  if (!isRole(value)) {
    throw new Error(`У сотрудника ${staffId} неизвестная роль «${value}»`);
  }
  return value;
}

function fail(action: string, error: { message: string }): never {
  throw new Error(`Supabase: ${action} — ${error.message}`);
}

/** Имена сотрудников по идентификаторам — одним запросом. */
async function staffNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const { data, error } = await supabaseAdmin()
    .from("staff")
    .select("id, name")
    .in("id", unique);
  if (error) fail("имена сотрудников", error);
  return new Map(data.map((row) => [row.id, row.name]));
}

export const supabaseDriver: DataDriver = {
  async listLoginStaff() {
    const { data, error } = await supabaseAdmin()
      .from("staff")
      .select("id, name, role")
      .eq("active", true)
      .order("name");
    if (error) fail("список сотрудников", error);
    return data.map<StaffSummary>((row) => ({
      id: row.id,
      name: row.name,
      role: asRole(row.role, row.id),
    }));
  },

  async listAllStaff() {
    const { data, error } = await supabaseAdmin()
      .from("staff")
      .select("id, name, role, active, locked_until")
      .order("active", { ascending: false })
      .order("name");
    if (error) fail("список сотрудников", error);
    return data.map<StaffRecord>((row) => ({
      id: row.id,
      name: row.name,
      role: asRole(row.role, row.id),
      active: row.active,
      lockedUntil: row.locked_until ? new Date(row.locked_until) : null,
    }));
  },

  async findCredentials(staffId) {
    const { data, error } = await supabaseAdmin()
      .from("staff")
      .select("id, name, role, pin_hash, failed_attempts, locked_until, active")
      .eq("id", staffId)
      .maybeSingle();
    if (error) fail("поиск сотрудника", error);
    if (!data || !data.active) return null;
    return {
      id: data.id,
      name: data.name,
      role: asRole(data.role, data.id),
      pinHash: data.pin_hash,
      failedAttempts: data.failed_attempts,
      lockedUntil: data.locked_until ? new Date(data.locked_until) : null,
    } satisfies StaffCredentials;
  },

  async registerFailedAttempt(staffId, failedAttempts, lockedUntil) {
    const { error } = await supabaseAdmin()
      .from("staff")
      .update({
        failed_attempts: failedAttempts,
        locked_until: lockedUntil ? lockedUntil.toISOString() : null,
      })
      .eq("id", staffId);
    if (error) fail("счётчик неверных попыток", error);
  },

  async clearFailedAttempts(staffId) {
    const { error } = await supabaseAdmin()
      .from("staff")
      .update({ failed_attempts: 0, locked_until: null })
      .eq("id", staffId);
    if (error) fail("сброс счётчика попыток", error);
  },

  async findStaff(staffId) {
    const { data, error } = await supabaseAdmin()
      .from("staff")
      .select("id, name, role, active")
      .eq("id", staffId)
      .maybeSingle();
    if (error) fail("поиск сотрудника", error);
    if (!data || !data.active) return null;
    return { id: data.id, name: data.name, role: asRole(data.role, data.id) };
  },

  async createStaff(input: NewStaff) {
    const { data, error } = await supabaseAdmin()
      .from("staff")
      .insert({ name: input.name, role: input.role, pin_hash: input.pinHash })
      .select("id, name, role")
      .single();
    if (error) fail("создание сотрудника", error);
    return { id: data.id, name: data.name, role: asRole(data.role, data.id) };
  },

  async setStaffPin(staffId, pinHash) {
    // Новый PIN снимает и блокировку: иначе человек не войдёт ещё 15 минут.
    const { error } = await supabaseAdmin()
      .from("staff")
      .update({ pin_hash: pinHash, failed_attempts: 0, locked_until: null })
      .eq("id", staffId);
    if (error) fail("смена PIN", error);
  },

  async setStaffActive(staffId, active) {
    const { error } = await supabaseAdmin()
      .from("staff")
      .update({ active })
      .eq("id", staffId);
    if (error) fail("отключение сотрудника", error);
  },

  async setStaffRole(staffId, role) {
    const { error } = await supabaseAdmin()
      .from("staff")
      .update({ role })
      .eq("id", staffId);
    if (error) fail("смена роли", error);
  },

  async listDiningTables() {
    const { data, error } = await supabaseAdmin()
      .from("dining_tables")
      .select("code, zone, sort")
      .order("sort");
    if (error) fail("список столов", error);
    return data.map<DiningTable>((row) => ({
      code: row.code,
      zone: row.zone as DiningTableZone,
      sort: row.sort,
    }));
  },

  async getOrCreateShift(shiftDate) {
    const db = supabaseAdmin();

    const existing = await db
      .from("shifts")
      .select("id, shift_date, booked, walkins")
      .eq("shift_date", shiftDate)
      .maybeSingle();
    if (existing.error) fail("поиск смены", existing.error);
    if (existing.data) return toShift(existing.data);

    const created = await db
      .from("shifts")
      .insert({ shift_date: shiftDate })
      .select("id, shift_date, booked, walkins")
      .maybeSingle();

    // Смену мог создать параллельный запрос: shift_date уникален.
    if (created.error) {
      const retry = await db
        .from("shifts")
        .select("id, shift_date, booked, walkins")
        .eq("shift_date", shiftDate)
        .maybeSingle();
      if (retry.error) fail("создание смены", retry.error);
      if (!retry.data) fail("создание смены", created.error);
      return toShift(retry.data);
    }
    if (!created.data) throw new Error("Смена не создалась и не нашлась");
    return toShift(created.data);
  },

  async findPreviousShift(beforeShiftDate) {
    const { data, error } = await supabaseAdmin()
      .from("shifts")
      .select("id, shift_date, booked, walkins")
      .lt("shift_date", beforeShiftDate)
      .order("shift_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) fail("прошлая смена", error);
    return data ? toShift(data) : null;
  },

  async setShiftCounts(shiftId, counts) {
    const { error } = await supabaseAdmin()
      .from("shifts")
      .update({ booked: counts.booked, walkins: counts.walkins })
      .eq("id", shiftId);
    if (error) fail("счётчики смены", error);
  },

  async listTags() {
    const { data, error } = await supabaseAdmin()
      .from("entry_tags")
      .select("id, label, sort, active")
      .order("sort")
      .order("label");
    if (error) fail("справочник тегов", error);
    return data.map<EntryTagDef>((row) => ({ ...row }));
  },

  async createTag(input) {
    const { data, error } = await supabaseAdmin()
      .from("entry_tags")
      .insert({ label: input.label, sort: input.sort })
      .select("id, label, sort, active")
      .single();
    if (error) fail("новый тег", error);
    return { ...data };
  },

  async updateTag(tagId, edit) {
    const { error } = await supabaseAdmin()
      .from("entry_tags")
      .update(edit)
      .eq("id", tagId);
    if (error) fail("правка тега", error);
  },

  async listEntries(shiftId) {
    const { data, error } = await supabaseAdmin()
      .from("entries")
      .select(ENTRY_COLUMNS)
      .eq("shift_id", shiftId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (error) fail("лента записей", error);
    return enrich(data);
  },

  async listAnnouncements(sinceShiftDate) {
    const db = supabaseAdmin();
    // Смены с нужной даты — отдельным запросом: фильтр по связанной
    // таблице в or() PostgREST не поддерживает.
    const recent = await db
      .from("shifts")
      .select("id")
      .gte("shift_date", sinceShiftDate);
    if (recent.error) fail("смены для объявлений", recent.error);
    const shiftIds = recent.data.map((row) => row.id);

    const condition =
      shiftIds.length > 0
        ? `pinned.eq.true,shift_id.in.(${shiftIds.join(",")})`
        : "pinned.eq.true";

    const { data, error } = await db
      .from("entries")
      .select(ENTRY_COLUMNS)
      .eq("kind", "announcement")
      .is("deleted_at", null)
      .or(condition)
      .order("created_at", { ascending: false });
    if (error) fail("объявления", error);
    return enrich(data);
  },

  async findEntry(entryId) {
    const { data, error } = await supabaseAdmin()
      .from("entries")
      .select("id, kind, tag_ids, author_id, created_at, deleted_at")
      .eq("id", entryId)
      .maybeSingle();
    if (error) fail("поиск записи", error);
    if (!data) return null;
    return {
      id: data.id,
      kind: data.kind as EntryKind,
      tagIds: data.tag_ids,
      authorId: data.author_id,
      createdAt: data.created_at,
      deletedAt: data.deleted_at,
    };
  },

  async uploadEntryPhoto({ bytes, contentType }) {
    const extension = contentType === "image/webp" ? "webp" : "jpg";
    const name = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${extension}`;

    const { error } = await supabaseAdmin()
      .storage.from(PHOTO_BUCKET)
      .upload(name, bytes, { contentType, upsert: false });
    if (error) fail("загрузка фото", error);

    return name;
  },

  async createEntry(input: NewEntry) {
    const { data, error } = await supabaseAdmin()
      .from("entries")
      .insert({
        shift_id: input.shiftId,
        author_id: input.authorId,
        kind: input.kind,
        tag_ids: input.tagIds,
        note: input.note,
        table_code: input.tableCode,
        needs_action: input.needsAction,
        pinned: input.pinned,
        photo_path: input.photoPath,
      })
      .select("id")
      .single();
    if (error) fail("создание записи", error);
    return data.id;
  },

  async updateEntry(entryId, edit: EntryEdit) {
    const { error } = await supabaseAdmin()
      .from("entries")
      .update({
        tag_ids: edit.tagIds,
        note: edit.note,
        table_code: edit.tableCode,
        edited_at: new Date().toISOString(),
      })
      .eq("id", entryId);
    if (error) fail("правка записи", error);
  },

  async softDeleteEntry(entryId, byStaffId) {
    const { error } = await supabaseAdmin()
      .from("entries")
      .update({ deleted_at: new Date().toISOString(), deleted_by: byStaffId })
      .eq("id", entryId);
    if (error) fail("удаление записи", error);
  },

  async setEntryPinned(entryId, pinned) {
    const { error } = await supabaseAdmin()
      .from("entries")
      .update({ pinned })
      .eq("id", entryId);
    if (error) fail("закрепление объявления", error);
  },

  async acknowledgeAnnouncement(entryId, staffId) {
    // upsert с ignoreDuplicates: второе нажатие не плодит отметок и не
    // сдвигает время первого прочтения.
    const { error } = await supabaseAdmin()
      .from("announcement_reads")
      .upsert(
        { entry_id: entryId, staff_id: staffId },
        { onConflict: "entry_id,staff_id", ignoreDuplicates: true },
      );
    if (error) fail("отметка о прочтении", error);
  },

  async listTasks() {
    // Задачи не привязаны к смене и поэтому переносятся сами собой:
    // от старых к новым, чтобы залежавшееся было видно.
    const { data, error } = await supabaseAdmin()
      .from("tasks")
      .select(
        "id, title, category, status, note, created_at, closed_at, closed_by, source_entry_id",
      )
      .order("created_at", { ascending: true });
    if (error) fail("список задач", error);

    const names = await staffNames(
      data.map((row) => row.closed_by).filter((id): id is string => !!id),
    );

    return data.map<Task>((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      status: row.status as TaskStatus,
      note: row.note,
      createdAt: row.created_at,
      closedAt: row.closed_at,
      closedByName: row.closed_by ? (names.get(row.closed_by) ?? null) : null,
      sourceEntryId: row.source_entry_id,
    }));
  },

  async createTask(input: NewTask) {
    const { error } = await supabaseAdmin().from("tasks").insert({
      title: input.title,
      category: input.category,
      note: input.note,
      source_entry_id: input.sourceEntryId,
      created_by: input.createdBy,
    });
    if (error) fail("создание задачи", error);
  },

  async setTaskStatus(taskId, status, byStaffId) {
    const done = status === "done";
    const { error } = await supabaseAdmin()
      .from("tasks")
      .update({
        status,
        closed_at: done ? new Date().toISOString() : null,
        closed_by: done ? byStaffId : null,
      })
      .eq("id", taskId);
    if (error) fail("статус задачи", error);
  },

  async changeStamp() {
    const { data, error } = await supabaseAdmin().rpc("kok_change_stamp");
    if (error) fail("метка изменений", error);
    return data;
  },
};

const ENTRY_COLUMNS =
  "id, kind, created_at, edited_at, tag_ids, note, table_code, author_id, photo_path, pinned, shifts!inner(shift_date)";

type EntryRowData = {
  id: string;
  kind: string;
  created_at: string;
  edited_at: string | null;
  tag_ids: string[];
  note: string | null;
  table_code: string | null;
  author_id: string;
  photo_path: string | null;
  pinned: boolean;
  shifts: { shift_date: string };
};

/**
 * Достраивает записи: имена авторов, статус задачи, отметки о прочтении
 * и подписанные ссылки на фото. Каждое — одним запросом на всю пачку.
 */
async function enrich(rows: EntryRowData[]): Promise<FeedEntry[]> {
  if (rows.length === 0) return [];
  const db = supabaseAdmin();
  const ids = rows.map((row) => row.id);

  // Статус «требует действий» живёт в задаче, а не во флаге записи:
  // иначе закрытая задача продолжала бы подсвечивать карточку.
  const [tasks, reads] = await Promise.all([
    db
      .from("tasks")
      .select("id, status, closed_by, source_entry_id")
      .in("source_entry_id", ids),
    db
      .from("announcement_reads")
      .select("entry_id, staff_id, read_at")
      .in(
        "entry_id",
        rows.filter((row) => row.kind === "announcement").map((row) => row.id),
      ),
  ]);
  if (tasks.error) fail("задачи записей", tasks.error);
  if (reads.error) fail("отметки о прочтении", reads.error);

  const names = await staffNames([
    ...rows.map((row) => row.author_id),
    ...tasks.data.map((row) => row.closed_by).filter((id): id is string => !!id),
  ]);

  const taskByEntry = new Map(
    tasks.data
      .filter((row) => row.source_entry_id)
      .map((row) => [row.source_entry_id as string, row]),
  );

  // Бакет закрытый: ссылки подписываем пачкой на время показа ленты.
  const paths = rows
    .map((row) => row.photo_path)
    .filter((path): path is string => Boolean(path));
  const links = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await db.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(paths, PHOTO_URL_TTL);
    if (signed.error) fail("ссылки на фото", signed.error);
    for (const item of signed.data) {
      if (item.path && item.signedUrl) links.set(item.path, item.signedUrl);
    }
  }

  return rows.map<FeedEntry>((row) => {
    const task = taskByEntry.get(row.id);
    return {
      id: row.id,
      kind: row.kind as EntryKind,
      shiftDate: row.shifts.shift_date,
      createdAt: row.created_at,
      editedAt: row.edited_at,
      tagIds: row.tag_ids,
      note: row.note ?? "",
      tableCode: row.table_code,
      authorId: row.author_id,
      authorName: names.get(row.author_id) ?? "—",
      photoUrl: row.photo_path ? (links.get(row.photo_path) ?? null) : null,
      pinned: row.pinned,
      reads: reads.data
        .filter((read) => read.entry_id === row.id)
        .map((read) => ({ staffId: read.staff_id, readAt: read.read_at })),
      task: task
        ? {
            id: task.id,
            status: task.status as TaskStatus,
            closedByName: task.closed_by
              ? (names.get(task.closed_by) ?? null)
              : null,
          }
        : null,
    };
  });
}

function toShift(row: {
  id: string;
  shift_date: string;
  booked: number | null;
  walkins: number | null;
}): Shift {
  return {
    id: row.id,
    shiftDate: row.shift_date,
    booked: row.booked,
    walkins: row.walkins,
  };
}
