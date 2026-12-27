import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import type { ClearingList } from "./clearing-list";
import { ClearingUpload } from "./clearing-upload";
import { ClearingsTable } from "./clearings-table";
import {
  type StaffViolationParams,
  staffViolationsAddress,
} from "./violation-address";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import styles from "./violations.module.css";

/**
 * "Riwayat pemutihan" of the semester of the rekap, for Pengelola Asrama,
 * BAM - KI, BAM - Kabid Sisfo and Kepala Unit, with "Unggah
 * advokasi diterima" and "Batalkan" for an account that `clears`. The rows are made anew for each page, so an
 * answer shown on one is not kept on another.
 */
export function ClearingsPanel({
  clearings,
  params,
  clears,
  ownStudentId,
}: {
  clearings: ClearingList;
  params: StaffViolationParams;
  clears: boolean;
  ownStudentId: string | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Riwayat pemutihan</h2>
      <p className={styles.sub}>
        Pelanggaran dari berkas BAM yang advokasinya diterima BAM. Data ini
        tidak lagi tampil di pengumuman dan poinnya tidak dihitung.
      </p>
      {clears && <ClearingUpload />}
      <ClearingsTable
        key={clearings.page}
        rows={clearings.rows}
        clears={clears}
        ownStudentId={ownStudentId}
      />
      {clearings.matching > 0 && (
        <ListPager
          page={clearings.page}
          matching={clearings.matching}
          pageSize={VIOLATIONS_PAGE_SIZE}
          noun="pemutihan"
          keepsPlace
          stepsOnOnePage={false}
          addressOf={(page) =>
            staffViolationsAddress({ ...params, clearingPage: page })
          }
        />
      )}
    </section>
  );
}
