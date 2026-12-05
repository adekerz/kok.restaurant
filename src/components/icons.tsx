import type { ModuleIcon } from "@/lib/modules";

/**
 * Иконки портала: одна сетка 24 px, штрих 1.7, скруглённые концы.
 * Нарисованы вручную, чтобы не тянуть библиотеку ради двух десятков знаков.
 */
const PATHS: Record<ModuleIcon | UiIcon, React.ReactNode> = {
  home: <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z" />,
  logbook: (
    <>
      <path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6Z" />
      <path d="M6 3.5v17M9.5 8h5.5M9.5 11.5h5.5M9.5 15h3" />
    </>
  ),
  tasks: <path d="M4 7.5 6 9.5 9.5 6M4 16.5 6 18.5 9.5 15M13 8h7M13 17h7" />,
  megaphone: (
    <>
      <path d="M4 10v4a1 1 0 0 0 1 1h2l8 4V5L7 9H5a1 1 0 0 0-1 1Z" />
      <path d="M18 9.5a3.5 3.5 0 0 1 0 5M8 15l1 4.5" />
    </>
  ),
  book: <path d="M5 4.5h9a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5ZM16.5 7H19v12.5H7.5" />,
  people: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5M16 6.2a2.8 2.8 0 0 1 0 5.3M17.5 14.9c1.6.6 2.7 1.9 3 4.1" />
    </>
  ),
  tag: (
    <>
      <path d="M4 4h7l9 9-7 7-9-9V4Z" />
      <circle cx="8.5" cy="8.5" r="1.3" />
    </>
  ),
  check: <path d="M5 12.5 10 17l9-10" />,
  graduation: <path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5ZM7 11.5V16c1.5 1.5 3 2 5 2s3.5-.5 5-2v-4.5" />,
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="1.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  wrench: <path d="M14.5 5.5a4 4 0 0 0 4.9 4.9L11 18.8a2 2 0 0 1-2.8-2.8l8.4-8.4a4 4 0 0 0-2.1-2.1Z" />,
  phone: <path d="M6.5 4h3l1.5 4-2 1.3a11 11 0 0 0 5.7 5.7L16 13l4 1.5v3A2 2 0 0 1 18 19.5C10.5 19 5 13.5 4.5 6A2 2 0 0 1 6.5 4Z" />,
  sparkles: <path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2" />,

  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  collapse: <path d="M15 6l-6 6 6 6M20 4v16" />,
  pin: <path d="M9 4h6l-1 5 3 3v1.5H7V12l3-3-1-5ZM12 13.5V20" />,
  eye: (
    <>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  alert: <path d="M12 4 3 19.5h18L12 4ZM12 10v4.5M12 17v.5" />,
  logout: <path d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10" />,
  more: (
    <>
      <circle cx="6" cy="12" r="1.2" />
      <circle cx="12" cy="12" r="1.2" />
      <circle cx="18" cy="12" r="1.2" />
    </>
  ),
  table: (
    <>
      <rect x="4" y="7" width="16" height="6" rx="1" />
      <path d="M7 13v5M17 13v5" />
    </>
  ),
  filter: <path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5Z" />,
  handover: <path d="M4 12h12M12 7l5 5-5 5M20 5v14" />,
};

export type UiIcon =
  | "search"
  | "plus"
  | "menu"
  | "close"
  | "chevron"
  | "collapse"
  | "pin"
  | "eye"
  | "alert"
  | "logout"
  | "more"
  | "table"
  | "filter"
  | "handover";

export function Icon({
  name,
  className = "size-5",
}: {
  name: ModuleIcon | UiIcon;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}
