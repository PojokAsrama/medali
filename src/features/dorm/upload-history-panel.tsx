import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import { UploadHistoryTable } from "./upload-history-table";
import {
  type StaffViolationParams,
  staffViolationsAddress,
} from "./violation-address";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import type { UploadHistory } from "./violation-uploads";
import styles from "./violations.module.css";

/**
 * "Riwayat unggahan" for BAM - KI and BAM - Kabid Sisfo: each violation
 * file saved, who saved it and when, how many rows, and "Batalkan" for 7
 * days after its saving.
 */
export function UploadHistoryPanel({
  history,
  params,
}: {
  history: UploadHistory;
  params: StaffViolationParams;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Riwayat unggahan</h2>
      <p className={styles.sub}>
        Berkas pelanggaran dari BAM vercel yang disimpan. Batalkan dalam 7 hari
        sejak disimpan untuk mengeluarkan semua barisnya; id_bam-nya lalu dapat
        diunggah lagi.
      </p>
      {/* Made anew for each page, so an answer shown on one is not kept on another. */}
      <UploadHistoryTable key={history.page} uploads={history.rows} />
      {history.matching > 0 && (
        <ListPager
          page={history.page}
          matching={history.matching}
          pageSize={VIOLATIONS_PAGE_SIZE}
          noun="unggahan"
          keepsPlace
          stepsOnOnePage={false}
          addressOf={(page) =>
            staffViolationsAddress({ ...params, uploadPage: page })
          }
        />
      )}
    </section>
  );
}
