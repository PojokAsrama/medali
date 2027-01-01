"use client";

import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { FLOOR_CHOICE_WORDS } from "./floor-choices";
import { isOwnRecord } from "./own-record";
import { OwnRecordNote } from "./own-record-note";
import type { ViolationProposal } from "./violation-proposal";
import { proposalKey } from "./violation-proposal-input";
import styles from "./violations.module.css";

/** Which list of proposals it is: of the floor attendance or the cleaning. */
export type ProposalsFrom = "attendance" | "cleaning";

/** What the column of what was missed is called. */
const COLUMNS: Record<ProposalsFrom, { missed: string }> = {
  attendance: { missed: "Presensi" },
  cleaning: { missed: "Bukti" },
};

/**
 * The proposals of a page, each with a tick "Jadwalkan" that is sent with
 * the form around it, but not on the account's own mark.
 */
export function ViolationProposalsTable({
  rows,
  from,
  ticked,
  onTick,
  ownStudentId,
}: {
  rows: ViolationProposal[];
  from: ProposalsFrom;
  /** The ticked rows, by `proposalKey`. */
  ticked: ReadonlySet<string>;
  onTick: (key: string, isTicked: boolean) => void;
  ownStudentId: string | null;
}) {
  const { missed } = COLUMNS[from];
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Kegiatan</th>
            <th>{missed}</th>
            <th>Jenis pelanggaran</th>
            <th>Poin</th>
            <th>Jadwalkan</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = proposalKey(row);
            return (
              <tr key={key}>
                <td className={shared.rowHeading} data-title="Mahasiswa">
                  <b className={shared.typed}>{row.name}</b>
                  <small className={shared.detail}>
                    {row.nim} · {DORM_SHORT_NAMES[row.dorm]}
                  </small>
                </td>
                <td data-title="Kegiatan">
                  <span className={shared.typed}>{row.activityName}</span>
                  <small className={shared.detail}>{shownDay(row.day)}</small>
                </td>
                <td data-title={missed}>
                  {row.markWords ?? FLOOR_CHOICE_WORDS[row.mark]}
                </td>
                <td data-title="Jenis pelanggaran">
                  <span className={shared.typed}>{row.typeName}</span>
                </td>
                <td data-title="Poin">{row.points}</td>
                <td data-title="Jadwalkan">
                  {isOwnRecord(ownStudentId, row.studentId) ? (
                    <OwnRecordNote />
                  ) : (
                    <label className={styles.tick}>
                      <input
                        type="checkbox"
                        name="proposal"
                        value={key}
                        aria-label={`Jadwalkan ${row.name}`}
                        checked={ticked.has(key)}
                        onChange={(event) => onTick(key, event.target.checked)}
                      />
                      Jadwalkan
                    </label>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
