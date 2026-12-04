import Link from "next/link";

export type FilterChip = {
  label: string;
  count: number;
  href: string;
  active: boolean;
};

/**
 * Полоса фильтров. Это ссылки, а не кнопки: фильтр живёт в адресе, поэтому
 * работает без JS, переживает перезагрузку и его можно переслать.
 *
 * Прокрутка заперта внутри полосы, иначе на 390 px поехала бы вся страница.
 */
export function FilterChips({ chips }: { chips: FilterChip[] }) {
  return (
    <nav aria-label="Фильтры ленты" className="min-w-0">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chips.map((chip) => (
          <li key={chip.href} className="shrink-0">
            <Link
              href={chip.href}
              aria-current={chip.active ? "true" : undefined}
              className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm whitespace-nowrap transition-colors ${
                chip.active
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line bg-surface text-ink"
              }`}
            >
              {chip.label}
              <span
                className={`tabular text-xs ${
                  chip.active ? "opacity-80" : "text-ink-muted"
                }`}
              >
                {chip.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
