import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/shell/page-skeleton";
import { TagAdmin } from "@/components/tag-admin";
import { requireUser } from "@/lib/auth/guard";
import { can } from "@/lib/auth/policy";
import { requestData } from "@/lib/data/request";

export const metadata: Metadata = { title: "Теги" };

export default function TagsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Tags />
    </Suspense>
  );
}

async function Tags() {
  const user = await requireUser();
  if (!can(user.role, "tags:manage")) {
    return (
      <main className="flex flex-1 flex-col gap-3 px-4 py-6 md:px-6">
        <h1 className="text-xl font-semibold">Доступа нет</h1>
        <p className="text-sm text-ink-muted">Справочник тегов ведёт администратор.</p>
      </main>
    );
  }
  const tags = await (await requestData()).listTags();
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6">
      <header>
        <h1 className="text-xl font-semibold md:text-2xl">Теги</h1>
        <p className="max-w-2xl text-sm text-ink-muted">
          Набор тегов для записей. Выключенный тег пропадает из формы, но остаётся
          на старых записях. Переименование безопасно: записи хранят тег, а не его
          название.
        </p>
      </header>
      <TagAdmin tags={tags} />
    </main>
  );
}
