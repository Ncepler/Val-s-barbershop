// The bookable days laid out as a calendar, one block per month.

import { addDays, formatDate, weekdayOf, type OpenDay } from "@/lib/booking/schedule";

const monthName = (month: string) =>
  new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));

export function DayPicker({ days, onPick }: { days: OpenDay[]; onPick: (date: string) => void }) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const today = days[0]?.date;
  const months = [...new Set(days.map((d) => d.date.slice(0, 7)))];

  return months.map((month) => {
    // Only the weeks that hold a day you can still look at.
    const listed = days.filter((d) => d.date.startsWith(month));
    const first = listed[0].date;
    const last = listed[listed.length - 1].date;
    const cells: string[] = [];
    for (let d = addDays(first, -weekdayOf(first)); d <= addDays(last, 6 - weekdayOf(last)); d = addDays(d, 1)) cells.push(d);

    return (
      <div key={month} className="bk-month">
        <h2 className="display">{monthName(month)}</h2>
        <div className="bk-cal">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <span key={d} className="bk-dow" aria-hidden="true">{d}</span>
          ))}
          {cells.map((date) => {
            if (!date.startsWith(month)) return <span key={date} />;
            const number = Number(date.slice(8));
            const day = byDate.get(date);
            if (!day) return <span key={date} className="bk-day" aria-hidden="true">{number}</span>;
            const isToday = date === today;
            return (
              <button
                key={date}
                type="button"
                className={`bk-day ${isToday ? "is-today" : ""}`}
                disabled={!day.slots.length}
                aria-label={`${isToday ? "Today, " : ""}${formatDate(date)}${day.slots.length ? "" : ", no times"}`}
                onClick={() => onPick(date)}
              >
                {number}
                {isToday && <small>Today</small>}
              </button>
            );
          })}
        </div>
      </div>
    );
  });
}
