import type { Metadata } from "next";
import { Suspense } from "react";

import { TaskList } from "@/components/task-list";
import { requireUser } from "@/lib/auth/guard";
import { can } from "@/lib/auth/policy";
import { requestData } from "@/lib/data/request";
import { openTasks } from "@/lib/tasks/open";

export const metadata: Metadata = { title: "Задачи" };

export default function TasksPage() {
  return (
    <Suspense fallback={<TasksSkeleton />}>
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
    <main className="flex flex-1 flex-col gap-4 px-4 py-4">
      <header>
        <h1 className="text-base font-semibold">Задачи</h1>
        <p className="text-sm text-ink-muted">
          {open > 0
            ? `${open} в работе · переносятся между сменами`
            : "Всё закрыто"}
        </p>
      </header>

      <TaskList tasks={tasks} canUpdate={can(user.role, "task:update")} />
    </main>
  );
}

function TasksSkeleton() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4" aria-hidden="true">
      <div className="h-10 w-40 rounded bg-surface-sunken" />
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-24 rounded-lg border border-line bg-surface"
        />
      ))}
    </main>
  );
}
