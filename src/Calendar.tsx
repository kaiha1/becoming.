import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type Entry, day, dateOf } from "./model";
import { useJournal } from "./store";
const fmt = (key: string, options: Intl.DateTimeFormatOptions) =>
  dateOf(key).toLocaleDateString("en-US", options);
export function Calendar({
  date,
  pick,
  checks,
  milestones,
}: {
  date: string;
  pick: (v: string) => void;
  checks: Entry[];
  milestones: Entry[];
}) {
  const today = day(
    new Date(),
    useJournal((state) => state.profile.timezone),
  );
  const [month, setMonth] = useState(date.slice(0, 7));
  useEffect(() => setMonth(date.slice(0, 7)), [date]);
  const first = month + "-01",
    d = dateOf(first),
    offset = (d.getDay() + 6) % 7,
    count = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  function move(n: number) {
    const start = dateOf(first);
    start.setMonth(start.getMonth() + n);
    setMonth(day(start).slice(0, 7));
  }
  return (
    <>
      <div className="month">
        <strong>{fmt(first, { month: "long", year: "numeric" })}</strong>
        <span>
          <button
            onClick={() => {
              setMonth(today.slice(0, 7));
              pick(today);
            }}
          >
            Today
          </button>
          <button aria-label="Previous month" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next month" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </span>
      </div>
      <div className="days">
        {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => (
          <small key={i}>{x}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <i key={"blank" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const key = month + "-" + String(i + 1).padStart(2, "0"),
            checked = checks.some((r) => r.checkin_date === key && r.completed),
            mark = milestones.some((r) => r.target_date === key);
          return (
            <button
              key={key}
              aria-label={
                fmt(key, { day: "numeric", month: "long", year: "numeric" }) +
                (checked ? " checked in" : "") +
                (mark ? " milestone" : "")
              }
              aria-pressed={key === date}
              className={
                (key === date ? "selected " : "") +
                (checked || mark ? "marked" : "")
              }
              onClick={() => pick(key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </>
  );
}
