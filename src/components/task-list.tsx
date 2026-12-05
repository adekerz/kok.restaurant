"use client";

import { useOptimistic, useState, useTransition } from "react";

import { setTaskStatusAction } from "@/app/(app)/tasks/actions";
import type { Task, TaskStatus } from "@/lib/data/types";
import { formatTaskAge } from "@/lib/tasks/age";

const STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Открыта",
  in_progress: "В работе",
  done: "Сделана",
};

/**
 * Список задач.
 *
 * Статус меняется оптимистично: кнопка перекрашивается сразу, а запрос
 * уходит следом. Если сервер откажет, состояние откатится само — useOptimistic
 * отбрасывает наложенное значение, когда приходят настоящие данные.
 */
export function TaskList({
  tasks,
  canUpdate,
}: {
  tasks: Task[];
  canUpdate: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [optimistic, applyOptimistic] = useOptimistic(
    tasks,
    (state: Task[], patch: { id: string; status: TaskStatus }) =>
      state.map((task) =>
        task.id === patch.id ? { ...task, status: patch.status } : task,
      ),
  );

  function change(taskId: string, status: TaskStatus) {
    startTransition(async () => {
      applyOptimistic({ id: taskId, status });
      const result = await setTaskStatusAction(taskId, status);
      if (!result.ok) setError(result.error);
      else setError(null);
    });
  }

  const active = optimistic.filter((task) => task.status !== "done");
  const done = optimistic.filter((task) => task.status === "done");

  return (
    <div className="flex max-w-3xl flex-col gap-4" aria-busy={pending}>
      {error ? (
        <p role="alert" className="text-sm text-attention">
          {error}
        </p>
      ) : null}

      {active.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-sm text-ink-muted">
          Открытых задач нет. Они появляются из записей с флагом «Требует
          действий».
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {active.map((task) => (
            <li key={task.id}>
              <TaskCard task={task} canUpdate={canUpdate} onChange={change} />
            </li>
          ))}
        </ol>
      )}

      {done.length > 0 ? (
        <details className="rounded-lg border border-line bg-surface">
          <summary className="min-h-12 cursor-pointer list-none px-3 py-3 text-sm text-ink-muted [&::-webkit-details-marker]:hidden">
            Сделано · {done.length}
          </summary>
          <ol className="flex flex-col gap-2 border-t border-line p-2">
            {done.map((task) => (
              <li key={task.id}>
                <TaskCard task={task} canUpdate={canUpdate} onChange={change} />
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

function TaskCard({
  task,
  canUpdate,
  onChange,
}: {
  task: Task;
  canUpdate: boolean;
  onChange: (taskId: string, status: TaskStatus) => void;
}) {
  // У открытой задачи важен возраст: он показывает, сколько смен её тянут.
  const meta =
    task.status === "open"
      ? formatTaskAge(task.createdAt)
      : task.status === "done" && task.closedByName
        ? `Решено · ${task.closedByName}`
        : STATUS_LABELS[task.status];

  return (
    <article
      className={`rounded-lg border border-line bg-surface p-3.5 ${
        task.status === "done" ? "opacity-70" : task.status === "open" ? "border-l-4 border-l-attention" : "border-l-4 border-l-accent"
      }`}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <span className="rounded-full bg-ash-soft px-2 py-0.5 text-xs text-ash-ink">
          {task.category}
        </span>
        <span className="shrink-0 text-xs text-ink-muted tabular">{meta}</span>
      </div>

      <p className="text-[15px] leading-snug">{task.title}</p>
      {task.note ? (
        <p className="mt-1 text-xs text-ink-muted">{task.note}</p>
      ) : null}

      {canUpdate ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {task.status !== "in_progress" && task.status !== "done" ? (
            <TaskButton onClick={() => onChange(task.id, "in_progress")}>
              В работу
            </TaskButton>
          ) : null}
          {task.status !== "done" ? (
            <TaskButton primary onClick={() => onChange(task.id, "done")}>
              Готово
            </TaskButton>
          ) : (
            <TaskButton onClick={() => onChange(task.id, "open")}>
              Вернуть
            </TaskButton>
          )}
        </div>
      ) : null}
    </article>
  );
}

function TaskButton({
  children,
  onClick,
  primary,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-md px-3 text-sm font-medium transition-colors ${
        primary
          ? "bg-primary text-on-primary active:bg-primary-hover"
          : "border border-line text-ink active:bg-surface-sunken"
      }`}
    >
      {children}
    </button>
  );
}
