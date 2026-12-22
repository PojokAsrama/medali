import Link from "next/link";
import shared from "@/ui/data-screen.module.css";
import styles from "./month-calendar.module.css";
import { calendarMonthAddress, markAddress } from "./month-calendar-address";
import {
  type CalendarMark,
  type CalendarMonth,
  isWaiting,
} from "./month-calendar-view";
import {
  AGREED_WORDS,
  CALENDAR_TITLE,
  EARLIER_MONTH,
  LATER_MONTH,
  listDayTitle,
  markStatusWords,
  NO_MARKS,
  THIS_MONTH,
  WAITING_WORDS,
} from "./month-calendar-words";
import {
  monthOfDay,
  monthsAfter,
  monthTitle,
  WEEKDAY_WORDS,
  weeksOf,
} from "./month-grid";

/**
 * The look of a mark: the shared badge in the colour of Pengajuan while it
 * waits, with a dashed line, else in the colour of Dijadwalkan.
 */
function lookOf(waiting: boolean, more = ""): string {
  const colour = waiting
    ? `${shared.warning} ${styles.waiting}`
    : `${shared.good} ${styles.agreed}`;
  return `${shared.badge} ${styles.mark} ${colour} ${more}`.trim();
}

/**
 * One request on its day: the hour and the student, in the colour of its
 * status, leading to that request alone in "Jadwal konseling". The status is also in words, for a screen reader and when the
 * pointer rests on it, so the colour is never the only sign.
 */
function Mark({ mark, month }: { mark: CalendarMark; month: string }) {
  const status = markStatusWords(mark.status);
  return (
    <Link
      href={markAddress(month, mark.id)}
      className={lookOf(isWaiting(mark.status))}
      title={status}
    >
      {mark.hour} {mark.name}
      <span className={shared.hidden}>, {status}</span>
    </Link>
  );
}

function MarkList({ marks, month }: { marks: CalendarMark[]; month: string }) {
  if (marks.length === 0) return null;
  return (
    <ul className={styles.marks}>
      {marks.map((mark) => (
        <li key={mark.id}>
          <Mark mark={mark} month={month} />
        </li>
      ))}
    </ul>
  );
}

/** The month shown and the buttons that move it. */
function MonthTop({ calendar }: { calendar: CalendarMonth }) {
  const { month, today } = calendar;
  return (
    <div className={styles.top}>
      <p className={styles.month}>{monthTitle(month)}</p>
      <nav className={styles.moves} aria-label="Bulan kalender">
        <Link
          href={calendarMonthAddress(monthsAfter(month, -1))}
          className={shared.quiet}
          scroll={false}
        >
          {EARLIER_MONTH}
        </Link>
        <Link
          href={calendarMonthAddress(null)}
          className={shared.quiet}
          scroll={false}
          aria-current={month === monthOfDay(today) ? "date" : undefined}
        >
          {THIS_MONTH}
        </Link>
        <Link
          href={calendarMonthAddress(monthsAfter(month, 1))}
          className={shared.quiet}
          scroll={false}
        >
          {LATER_MONTH}
        </Link>
      </nav>
    </div>
  );
}

/** The weeks of the month from Senin to Minggu, each day with its marks. */
function MonthGrid({
  calendar,
  byDay,
}: {
  calendar: CalendarMonth;
  byDay: Map<string, CalendarMark[]>;
}) {
  return (
    <div className={styles.grid}>
      {WEEKDAY_WORDS.map((weekday) => (
        <div key={weekday} className={styles.weekday} aria-hidden="true">
          {weekday}
        </div>
      ))}
      {weeksOf(calendar.month).flatMap((week, row) =>
        week.map((day, column) =>
          day === null ? (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a blank place has nothing but its place.
              key={`${row}-${column}`}
              className={`${styles.day} ${styles.blank}`}
              aria-hidden="true"
            />
          ) : (
            <div
              key={day}
              className={`${styles.day} ${day === calendar.today ? styles.today : ""}`}
              aria-current={day === calendar.today ? "date" : undefined}
            >
              <span className={styles.date}>
                <span className={shared.hidden}>{WEEKDAY_WORDS[column]}, </span>
                {Number(day.slice(8))}
              </span>
              <MarkList marks={byDay.get(day) ?? []} month={calendar.month} />
            </div>
          ),
        ),
      )}
    </div>
  );
}

/**
 * The month on a phone, where seven columns are too narrow: the days that
 * have requests, one under the other, each with its marks.
 */
function MonthList({
  calendar,
  byDay,
}: {
  calendar: CalendarMonth;
  byDay: Map<string, CalendarMark[]>;
}) {
  return (
    <div className={styles.list}>
      {byDay.size === 0 ? (
        <p className={shared.emptySection}>{NO_MARKS}</p>
      ) : (
        [...byDay].map(([day, marks]) => (
          <section
            key={day}
            className={`${styles.listDay} ${day === calendar.today ? styles.today : ""}`}
            aria-current={day === calendar.today ? "date" : undefined}
          >
            <h3 className={styles.listDate}>{listDayTitle(day)}</h3>
            <MarkList marks={marks} month={calendar.month} />
          </section>
        ))
      )}
    </div>
  );
}

function Legend() {
  return (
    <ul className={styles.legend} aria-label="Keterangan warna">
      <li>
        <span className={lookOf(true, styles.swatch)} />
        {WAITING_WORDS}
      </li>
      <li>
        <span className={lookOf(false, styles.swatch)} />
        {AGREED_WORDS}
      </li>
    </ul>
  );
}

/** The marks of each day, in the order they came: by hour. */
function marksByDay(marks: readonly CalendarMark[]) {
  const byDay = new Map<string, CalendarMark[]>();
  for (const mark of marks) {
    byDay.set(mark.day, [...(byDay.get(mark.day) ?? []), mark]);
  }
  return byDay;
}

/**
 * "Kalender konseling" of Konselor: a month from Senin to Minggu, each
 * day with the hour and student of every request on it, in the colour
 * of "Pengajuan" while it waits and of "Dijadwalkan" once agreed.
 */
export function MonthCalendarPanel({ calendar }: { calendar: CalendarMonth }) {
  const byDay = marksByDay(calendar.marks);
  return (
    <section className={shared.panel} id="kalender-konseling">
      <h2 className={shared.heading}>{CALENDAR_TITLE}</h2>
      <MonthTop calendar={calendar} />
      <MonthGrid calendar={calendar} byDay={byDay} />
      <MonthList calendar={calendar} byDay={byDay} />
      <Legend />
    </section>
  );
}
