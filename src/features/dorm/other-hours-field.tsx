import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import type { OtherHours } from "./activity-ids";
import { WEEKDAY_WORDS } from "./activity-words";

/** A row of the field, with the key it keeps while rows come and go. */
interface Row extends OtherHours {
  key: number;
}

/** At most one row for each day of the week. */
const MAX_ROWS = WEEKDAY_WORDS.length;

/**
 * One row: a tick for each day, then Mulai and Selesai. Each tick names
 * the place of its row, so the server can tell which row it belongs to.
 */
function HoursRow({
  row,
  place,
  onRemove,
}: {
  row: Row;
  place: number;
  onRemove: () => void;
}) {
  return (
    <div className={styles.otherRow}>
      <div className={shared.roles}>
        {WEEKDAY_WORDS.map((words, weekday) => (
          <label key={words} className={shared.role}>
            <input
              type="checkbox"
              name="otherWeekday"
              value={`${place}:${weekday}`}
              defaultChecked={row.weekdays.includes(weekday)}
            />
            {words}
          </label>
        ))}
      </div>
      <div className={styles.line}>
        <label className={`${shared.field} ${styles.lineTime}`}>
          Mulai
          <input
            name="otherStartTime"
            type="time"
            className={shared.input}
            defaultValue={row.startTime}
          />
        </label>
        <label className={`${shared.field} ${styles.lineTime}`}>
          Selesai
          <input
            name="otherEndTime"
            type="time"
            className={shared.input}
            defaultValue={row.endTime}
          />
        </label>
        <button type="button" className={shared.link} onClick={onRemove}>
          Hapus
        </button>
      </div>
    </div>
  );
}

/**
 * "Jam lain pada hari tertentu": rows of days that take other hours than
 * Mulai and Selesai. A row can be added and taken away.
 */
export function OtherHoursField({ start }: { start: OtherHours[] }) {
  const [rows, setRows] = useState<Row[]>(
    start.map((row, key) => ({ ...row, key })),
  );
  const [nextKey, setNextKey] = useState(start.length);

  function add() {
    setRows([
      ...rows,
      { key: nextKey, weekdays: [], startTime: "", endTime: "" },
    ]);
    setNextKey(nextKey + 1);
  }

  return (
    <fieldset className={`${styles.full} ${styles.group}`}>
      <legend className={shared.label}>Jam lain pada hari tertentu</legend>
      {rows.map((row, place) => (
        <HoursRow
          key={row.key}
          row={row}
          place={place}
          onRemove={() => setRows(rows.filter((one) => one.key !== row.key))}
        />
      ))}
      <div>
        <button
          type="button"
          className={shared.link}
          onClick={add}
          disabled={rows.length >= MAX_ROWS}
        >
          Tambah jam lain
        </button>
      </div>
    </fieldset>
  );
}
