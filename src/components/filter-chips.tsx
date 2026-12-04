"use client";

export type FilterChip = {
  id: string;
  label: string;
  count: number;
};

/**
 * Полоса фильтров.
 *
 * Фильтрация идёт на клиенте: все записи смены уже загружены, и гонять ради
 * них запрос на сервер — значит заставлять официанта ждать на каждое нажатие.
 *
 * Прокрутка заперта внутри полосы, иначе на 390 px поехала бы вся страница.
 */
export function FilterChips({
  chips,
  active,
  onSelect,
}: {
  chips: FilterChip[];
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav aria-label="Фильтры ленты" className="min-w-0">
      <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {chips.map((chip) => {
          const selected = chip.id === active;
          return (
            <li key={chip.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(chip.id)}
                aria-pressed={selected}
                className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm whitespace-nowrap transition-colors ${
                  selected
                    ? "border-primary bg-primary text-on-primary"
                    : "border-line bg-surface text-ink"
                }`}
              >
                {chip.label}
                <span
                  className={`tabular text-xs ${
                    selected ? "opacity-80" : "text-ink-muted"
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
