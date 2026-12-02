import shared from "@/ui/data-screen.module.css";
import styles from "./cohort-assignments.module.css";
import { GroupFileUpload } from "./group-file-upload";

/** "2. Bentuk kelompok". */
export function FormingPanel({ cohortYear }: { cohortYear: number }) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>2. Bentuk kelompok</h2>
      {/* Made anew for each angkatan, so no file of another shows here. */}
      <GroupFileUpload key={cohortYear} cohortYear={cohortYear} />
      <p className={styles.hint}>
        Mahasiswa baru yang tidak ada di berkas tetap belum punya kelompok dan
        bisa ditambahkan dengan "Tambah anggota".
      </p>
    </section>
  );
}
