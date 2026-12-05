import type { Metadata } from "next";

import { DEFAULT_TAGS } from "@/lib/entries/tags";

export const metadata: Metadata = { title: "Правила" };

const SCHEDULE = [
  ["Приход", "12:00"],
  ["Лайнап", "12:45"],
  ["Открытие", "13:00"],
  ["Закрытие", "01:00, по пятницам и субботам 02:00"],
];

/** Подсказки к исходному набору тегов. Админ может добавить свои — тогда без подсказки. */
const TAG_HINTS: Record<(typeof DEFAULT_TAGS)[number], string> = {
  ДР: "День рождения или другой праздник за столом",
  VIP: "Гости, которых знает руководство, VIP 1 и VIP 2",
  "Гость отеля": "Живёт в Diplomat — важно для счёта и сервиса",
  Комплимент: "Что подарили и почему. Только после согласования с менеджером",
  Жалоба: "Гость остался недоволен — что именно и что сделали",
  Похвала: "Что гостю понравилось и кого он отметил",
  Блюдо: "Качество, подача, возврат на кухню",
  "Долгая подача": "Гость ждал дольше обычного",
  "Стоп-лист": "Что закончилось. Дублируется в IIKO и рабочей группе",
  "Оборудование/температура": "Сломалось, холодно или жарко в зале",
  Кальян: "Лаундж и кальянная: заказы, жалобы, расход",
  Сервис: "Скорость, ошибки в обслуживании",
  Персонал: "Опоздания, замены, обучение",
  Списание: "Бой, брак, порча",
  "Пожелание гостя": "Чего не хватило: указатели, молельная комната, напиток",
};

export default function RulesPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:grid md:grid-cols-2 md:items-start md:px-6 md:py-6">
      <header className="md:col-span-2">
        <h1 className="text-xl font-semibold md:text-2xl">Правила смены</h1>
        <p className="text-sm text-ink-muted">
          Коротко о том, как мы работаем и как вести логбук.
        </p>
      </header>

      <Section title="Режим">
        <dl className="flex flex-col gap-1.5 text-sm">
          {SCHEDULE.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-ink-muted">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-ink-muted">
          В будни в смене три официанта, по пятницам и субботам четыре.
        </p>
      </Section>

      <Section title="Смена и полночь">
        <p className="text-sm">
          Сутки логбука начинаются в 05:00. Запись, сделанная в час ночи,
          относится к той же смене, что и вечер до неё, — закрывать и заводить
          новую смену вручную не нужно.
        </p>
      </Section>

      <Section title="Кто за что отвечает">
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          <li>Менеджер ресторана отвечает за всю смену.</li>
          <li>Сервис-менеджер — за сервис и ситуации с гостями.</li>
          <li>
            Все проблемы — по блюдам, оборудованию и прочему — получает
            менеджер. Отдельных ролей-исполнителей нет.
          </li>
          <li>Комплименты согласовываются только через менеджера.</li>
        </ul>
      </Section>

      <Section title="Как писать записи">
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          <li>
            Пишите, <strong>что случилось и что исправить</strong>, а не кто
            виноват. Логбук нужен, чтобы проблема не повторилась.
          </li>
          <li>
            Если проблему нужно довести до конца — ставьте «Требует действий».
            Из такой записи появляется задача, и она переходит в следующую
            смену, пока её не закроют.
          </li>
          <li>
            Не записывайте персональные данные гостей: имена, телефоны, номера
            карт. Достаточно стола и сути.
          </li>
        </ul>
      </Section>

      <Section title="Теги">
        <dl className="flex flex-col gap-2 text-sm">
          {DEFAULT_TAGS.map((tag) => (
            <div key={tag}>
              <dt className="font-medium">{tag}</dt>
              <dd className="text-ink-muted">{TAG_HINTS[tag]}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-ink-muted">
          Тегов можно ставить несколько: «Жалоба» и «Долгая подача» вместе — это
          нормально. Теги сами задач не создают, для этого есть флаг «Требует
          действий». Объявление — не тег, а отдельный тип записи: его пишет
          менеджер, без стола, и каждый отмечает «Ознакомлен».
        </p>
      </Section>
    </main>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-2 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}
