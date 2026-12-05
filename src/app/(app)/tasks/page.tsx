import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/shell/page-skeleton";
import { TaskList } from "@/components/task-list";
import { requireUser } from "@/lib/auth/guard";
import { can } from "@/lib/auth/policy";
import { requestData } from "@/lib/data/request";
import { openTasks } from "@/lib/tasks/open";

export const metadata: Metadata = { title: "Задачи" };

export default function TasksPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Tasks />
    </Suspense>
  );
}

async function Tasks() {
  const user = await requireUser();
  const tasks = await (await requestData()).listTasks();
  // Тот же предикат, что и у счётчика в ленте.
  const open = openTasks(tasks).length;

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6">
      <header>
        <h1 className="text-xl font-semibold md:text-2xl">Задачи</h1>
        <p className="text-sm text-ink-muted">
          {open > 0
            ? `Открыто: ${open}. Задачи переходят из смены в смену, пока их не закроют.`
            : "Всё закрыто"}
        </p>
      </header>

      <TaskList tasks={tasks} canUpdate={can(user.role, "task:update")} />
    </main>
  );
}
