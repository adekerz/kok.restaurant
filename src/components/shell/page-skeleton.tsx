/** Заглушка на время загрузки: повторяет сетку страницы, чтобы не прыгало. */
export function PageSkeleton() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6" aria-hidden="true">
      <div className="h-8 w-48 rounded bg-surface-sunken" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-24 rounded-xl border border-line bg-surface" />
        ))}
      </div>
      {[0, 1, 2].map((index) => (
        <div key={index} className="h-24 rounded-lg border border-line bg-surface" />
      ))}
    </main>
  );
}
