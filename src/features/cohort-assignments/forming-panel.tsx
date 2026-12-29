import shared from "@/ui/data-screen.module.css";
import type { AssignmentStatus } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import { FormingChoice } from "./forming-choice";

const PENETAPAN_HINT =
  'Mahasiswa yang tidak masuk kelompok mana pun tetap belum punya kelompok dan bisa ditambahkan dengan "Tambah anggota".';
const REGROUPING_HINT =
  'Setiap anggota aktif kelompok yang dirombak harus masuk satu kelompok baru. Mahasiswa tahapan ini yang belum punya kelompok bisa ikut ditambahkan dengan "Tambah anggota".';

/** "2. Bentuk kelompok". */
export function FormingPanel({
  stage,
  round,
  version,
  status,
}: {
  /** The Tahapan: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  /** 0 for the penetapan, and from 1 for a regrouping. */
  round: number;
  /** The version of the draft shown, or 0 without one. */
  version: number;
  /** Null while there is no draft to replace. */
  status: AssignmentStatus | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>2. Bentuk kelompok</h2>
      {/* Made anew for each Tahapan, so nothing of another shows here. */}
      <FormingChoice
        key={stage}
        stage={stage}
        round={round}
        version={version}
        status={status}
      />
      <p className={styles.hint}>
        {round > 0 ? REGROUPING_HINT : PENETAPAN_HINT}
      </p>
    </section>
  );
}
