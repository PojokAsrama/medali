import shared from "@/ui/data-screen.module.css";
import { type AssignmentStatus, STATUS_TITLES } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import type { ShownKey } from "./draft-change-input";
import type { GroupToRegroup } from "./old-groups";
import { OldGroupsForm } from "./old-groups-form";

/** "1. Pilih kelompok yang dirombak", for an account that prepares. */
export function OldGroupsPanel({
  shown,
  status,
  groups,
}: {
  shown: ShownKey;
  /** The status of the regrouping, or null while it is not started. */
  status: AssignmentStatus | null;
  /** The groups in force of the Tahapan. */
  groups: GroupToRegroup[];
}) {
  return (
    <section className={shared.panel}>
      <div className={styles.panelHead}>
        <div>
          <h2 className={shared.heading}>1. Pilih kelompok yang dirombak</h2>
          <p className={styles.sub}>
            Kelompok yang tidak dicentang tidak berubah. Selama perombakan belum
            ditetapkan, semua kelompok dan pengasuhnya berjalan seperti biasa.
          </p>
        </div>
        {status && (
          <span className={shared.badge}>{STATUS_TITLES[status]}</span>
        )}
      </div>
      {groups.length === 0 ? (
        <p className={shared.empty}>
          Tahapan ini belum punya kelompok pengasuhan yang berlaku.
        </p>
      ) : (
        <OldGroupsForm shown={shown} groups={groups} />
      )}
      <p className={styles.hint}>
        Daftar hadir sampai pertemuan terakhir itu tetap diisi pengasuh lama.
        Pengasuh baru mulai dari pertemuan berikutnya.
      </p>
    </section>
  );
}
