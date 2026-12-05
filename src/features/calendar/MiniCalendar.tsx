import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "../../i18n";
import "./MiniCalendar.css";

const WEEK_DAYS = ["日", "一", "二", "三", "四", "五", "六"];

type Cell = {
  key: string;
  day: number;
  inMonth: boolean;
  date: Date;
};

export function MiniCalendar() {
  const t = useTranslation();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const today = useMemo(() => new Date(), []);

  const { label, cells } = useMemo(() => {
    const base = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();

    const list: Cell[] = [];
    // iOS shows a full 6-week grid with the neighbouring months dimmed.
    for (let index = 0; index < 42; index += 1) {
      const date = new Date(year, month, 1 - firstWeekday + index);
      list.push({
        key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
        day: date.getDate(),
        inMonth: date.getMonth() === month,
        date,
      });
    }

    return { label: t.home.calendarLabel(year, month + 1), cells: list };
  }, [offset, t, today]);

  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;

  return (
    <section className="home-card home-card--calendar">
      <header className="home-card__head">
        <span className="home-card__title">{label}</span>
        <div className="home-card__actions">
          <button
            className="home-icon-button"
            type="button"
            aria-label={t.home.prevMonth}
            onClick={() => setOffset((value) => value - 1)}
          >
            <ChevronLeft size={13} strokeWidth={2.2} />
          </button>
          <button
            className="home-icon-button"
            type="button"
            aria-label={t.home.nextMonth}
            onClick={() => setOffset((value) => value + 1)}
          >
            <ChevronRight size={13} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      <div className="calendar-grid" role="grid">
        {WEEK_DAYS.map((day) => (
          <span className="calendar-week" key={day}>
            {day}
          </span>
        ))}
        {cells.map((cell) => (
          <button
            key={cell.key}
            type="button"
            className={[
              "calendar-day",
              cell.inMonth ? "" : "calendar-day--outside",
              cell.key === todayKey ? "calendar-day--today" : "",
              cell.key === selected ? "calendar-day--selected" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-label={`${cell.date.getFullYear()}-${cell.date.getMonth() + 1}-${cell.day}`}
            aria-pressed={cell.key === selected}
            onClick={() => setSelected(cell.key)}
          >
            {cell.day}
          </button>
        ))}
      </div>
    </section>
  );
}
