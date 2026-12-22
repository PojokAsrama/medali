import shared from "@/ui/data-screen.module.css";
import { toneBadge } from "@/ui/tone-badge";
import styles from "./counselling.module.css";
import { ChangedCell } from "./duty-changed";
import { DutySetTable } from "./duty-set-table";
import type { DutyList, DutyRow } from "./duty-view";
import { DUTY_HEADING, dutyDaysLine, NO_COUNSELLOR } from "./duty-words";

function DutyTableRow({ row }: { row: DutyRow }) {
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Konselor">
        <b className={shared.typed}>{row.name}</b>
      </td>
      <td data-title="Hari bertugas">
        {row.days.length === 0 ? (
          <span className={styles.sub}>{dutyDaysLine(row.days)}</span>
        ) : (
          dutyDaysLine(row.days)
        )}
      </td>
      <td data-title="Diubah">
        <ChangedCell row={row} />
      </td>
    </tr>
  );
}

/** The list to read; on a phone each Konselor is a card. */
function DutyTable({ rows }: { rows: DutyRow[] }) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Konselor</th>
            <th>Hari bertugas</th>
            <th>Diubah</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <DutyTableRow key={row.accountId} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * "Konselor yang bertugas": every Konselor, by name, with the weekdays
 * they are on duty and who changed them last. Kepala Unit ticks the days
 * and saves each Konselor; Konselor only read them.
 */
export function DutyPanel({ list }: { list: DutyList }) {
  return (
    <section className={`${shared.panel} ${styles.stack}`}>
      <div className={styles.panelHead}>
        <h2 className={shared.heading}>{DUTY_HEADING}</h2>
        <span className={toneBadge("plain")}>
          {list.rows.length.toLocaleString("id-ID")}
        </span>
      </div>
      {list.rows.length === 0 ? (
        <p className={shared.empty}>{NO_COUNSELLOR}</p>
      ) : list.maySet ? (
        <DutySetTable rows={list.rows} />
      ) : (
        <DutyTable rows={list.rows} />
      )}
    </section>
  );
}
