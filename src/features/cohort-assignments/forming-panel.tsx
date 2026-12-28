import shared from "@/ui/data-screen.module.css";
import type { AssignmentStatus } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import { GroupFileUpload } from "./group-file-upload";

/** "2. Bentuk kelompok". */
export function FormingPanel({
  stage,
  version,
  status,
}: {
  /** The Tahapan: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  /** The version of the draft shown, or 0 for a Tahapan without one. */
  version: number;
  /** Null for a Tahapan without a penetapan. */
  status: AssignmentStatus | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>2. Bentuk kelompok</h2>
      {/* Made anew for each Tahapan, so no file of another shows here. */}
      <GroupFileUpload
        key={stage}
        stage={stage}
        version={version}
        status={status}
      />
      <p className={styles.hint}>
        Mahasiswa yang tidak masuk kelompok mana pun dari berkas tetap belum
        punya kelompok dan bisa ditambahkan dengan "Tambah anggota".
      </p>
    </section>
  );
}
