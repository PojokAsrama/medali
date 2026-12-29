import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import styles from "./cohort-assignments.module.css";
import type { ShownSummary } from "./read-regroup-summary";
import type { GroupMove, MissingLists } from "./regroup-summary";

function MoveRow({ move }: { move: GroupMove }) {
  return (
    <tr>
      <td data-title="Dari kelompok">{move.from ?? "Belum punya kelompok"}</td>
      <td data-title="Ke kelompok">
        {move.to ?? (
          <span className={`${shared.badge} ${shared.warning}`}>
            Belum punya kelompok baru
          </span>
        )}
      </td>
      <td data-title="Mahasiswa">{move.students.toLocaleString("id-ID")}</td>
    </tr>
  );
}

function missingWords({ group, mentor, meetings }: MissingLists): string {
  const who = mentor ?? "Belum ada pengasuh";
  return `${who} (${group}): pertemuan ${meetings.join(", ")}`;
}

/**
 * "Ringkasan perombakan": what "Tetapkan" would do. Only students without
 * a new group hold it back, which the note of step 3 says as well.
 */
export function RegroupSummaryPanel({ summary }: { summary: ShownSummary }) {
  const { moves, missing, replacements, withoutGroup, added } = summary;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Ringkasan perombakan</h2>
      <p className={styles.sub}>
        {withoutGroup.toLocaleString("id-ID")} mahasiswa belum punya kelompok
        baru · {added.toLocaleString("id-ID")} mahasiswa yang belum punya
        kelompok ikut dimasukkan
      </p>
      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${shared.stacked}`}>
          <thead>
            <tr>
              <th>Dari kelompok</th>
              <th>Ke kelompok</th>
              <th>Mahasiswa</th>
            </tr>
          </thead>
          <tbody>
            {moves.map((move) => (
              <MoveRow key={move.key} move={move} />
            ))}
          </tbody>
        </table>
      </div>
      {missing.length > 0 && (
        <div className={styles.note}>
          Daftar hadir yang belum diisi pengasuh lama. Perombakan tetap bisa
          ditetapkan, dan pengasuh lama masih bisa mengisinya sampai semester
          berakhir.
          <ul className={styles.members}>
            {missing.map((one) => (
              <li key={one.groupId}>{missingWords(one)}</li>
            ))}
          </ul>
        </div>
      )}
      {replacements.length > 0 && (
        <div className={styles.note}>
          Penggantian pengasuh yang masih terjadwal ini dibatalkan saat
          perombakan ditetapkan.
          <ul className={styles.members}>
            {replacements.map((one) => (
              <li key={one.id}>
                {one.group}: {one.newMentor}, mulai {shownDay(one.startsOn)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
