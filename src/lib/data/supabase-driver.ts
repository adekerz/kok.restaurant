import "server-only";

import { isRole, type Role } from "@/lib/auth/policy";
import { supabaseAdmin } from "@/lib/supabase/server";
import type {
  DataDriver,
  DiningTable,
  DiningTableZone,
  FeedEntry,
  NewEntry,
  NewStaff,
  NewTask,
  Shift,
  StaffCredentials,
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
    if (existing.data) {
      return toShift(existing.data);
    }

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
    if (!created.data) {
      throw new Error("Смена не создалась и не нашлась");
    }
    return toShift(created.data);
  },

  async listEntries(shiftId) {
    const db = supabaseAdmin();

    const entries = await db
      .from("entries")
      .select(
        "id, created_at, tags, note, table_code, needs_action, author_id, photo_path",
      )
      .eq("shift_id", shiftId)
      .order("created_at", { ascending: false });
    if (entries.error) fail("лента записей", entries.error);
    if (entries.data.length === 0) return [];

    // Отдельный запрос вместо связи: сотрудников единицы, а join усложнил бы
    // типизацию без выигрыша.
    const authors = await db
      .from("staff")
      .select("id, name")
      .in("id", [...new Set(entries.data.map((row) => row.author_id))]);
    if (authors.error) fail("авторы записей", authors.error);
    const names = new Map(authors.data.map((row) => [row.id, row.name]));

    // Бакет закрытый: ссылки подписываем пачкой на время показа ленты.
    const paths = entries.data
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

    return entries.data.map<FeedEntry>((row) => ({
      id: row.id,
      createdAt: row.created_at,
      tags: row.tags,
      note: row.note ?? "",
      tableCode: row.table_code,
      needsAction: row.needs_action,
      authorName: names.get(row.author_id) ?? "—",
      photoUrl: row.photo_path ? (links.get(row.photo_path) ?? null) : null,
    }));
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
        tags: input.tags,
        note: input.note,
        table_code: input.tableCode,
        needs_action: input.needsAction,
        photo_path: input.photoPath,
      })
      .select("id")
      .single();
    if (error) fail("создание записи", error);
    return data.id;
  },

  async setShiftCounts(shiftId, counts) {
    const { error } = await supabaseAdmin()
      .from("shifts")
      .update({ booked: counts.booked, walkins: counts.walkins })
      .eq("id", shiftId);
    if (error) fail("счётчики смены", error);
  },

  async listTasks() {
    // Задачи не привязаны к смене и поэтому переносятся сами собой:
    // открытые сверху, внутри — от старых к новым, чтобы залежавшееся было видно.
    const { data, error } = await supabaseAdmin()
      .from("tasks")
      .select("id, title, category, status, note, created_at, closed_at, source_entry_id")
      .order("created_at", { ascending: true });
    if (error) fail("список задач", error);
    return data.map<Task>((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      status: row.status as TaskStatus,
      note: row.note,
      createdAt: row.created_at,
      closedAt: row.closed_at,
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

  async setTaskStatus(taskId, status) {
    const { error } = await supabaseAdmin()
      .from("tasks")
      .update({
        status,
        closed_at: status === "done" ? new Date().toISOString() : null,
      })
      .eq("id", taskId);
    if (error) fail("статус задачи", error);
  },
};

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
