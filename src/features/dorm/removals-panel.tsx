import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { ListPager } from "@/ui/list-pager";
import type { RemovalList, ShownRemoval } from "./removal-list";
import { NO_REMOVALS } from "./removal-words";
import {
  type StaffViolationParams,
  staffViolationsAddress,
} from "./violation-address";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import { punishmentText, shownHour } from "./violation-words";
import styles from "./violations.module.css";

/**
 * The rows of "Riwayat penghapusan": the student, the violation, Alasan,
 * who and when. A table, and cards on a phone.
 */
function RemovalsTable({ rows }: { rows: ShownRemoval[] }) {
  if (rows.length === 0) return <p className={shared.empty}>{NO_REMOVALS}</p>;
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Pelanggaran</th>
            <th>Alasan</th>
            <th>Oleh</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={shared.rowHeading} data-title="Mahasiswa">
                <b className={shared.typed}>{row.name}</b>
                <small className={shared.detail}>{row.nim}</small>
              </td>
              <td data-title="Pelanggaran">
                <span className={shared.typed}>
                  {shownDay(row.day)} · {row.reason}
                </span>
                <small className={`${shared.detail} ${shared.typed}`}>
                  {punishmentText(row.punishment, row.otherPunishment)}
                </small>
              </td>
              <td data-title="Alasan">
                <span className={shared.typed}>{row.removalReason}</span>
              </td>
              <td data-title="Oleh">
                <span className={shared.typed}>{row.removedBy}</span>
                <small className={shared.detail}>
                  {shownHour(row.removedAt)}
                </small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * "Riwayat penghapusan" of the semester of the rekap, for Pengelola
 * Asrama and Kepala Unit.
 */
export function RemovalsPanel({
  removals,
  params,
}: {
  removals: RemovalList;
  params: StaffViolationParams;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Riwayat penghapusan</h2>
      <p className={styles.sub}>
        Pelanggaran salah input yang dihapus BAM. Data ini tidak lagi tampil di
        pengumuman dan tidak dihitung.
      </p>
      <RemovalsTable rows={removals.rows} />
      {removals.matching > 0 && (
        <ListPager
          page={removals.page}
          matching={removals.matching}
          pageSize={VIOLATIONS_PAGE_SIZE}
          noun="penghapusan"
          keepsPlace
          stepsOnOnePage={false}
          addressOf={(page) =>
            staffViolationsAddress({ ...params, removalPage: page })
          }
        />
      )}
    </section>
  );
}
