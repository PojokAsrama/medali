import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import {
  type StaffViolationParams,
  staffViolationsAddress,
} from "./violation-address";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import { PROPOSAL_DAYS } from "./violation-proposal";
import type { ViolationProposals } from "./violation-proposals";
import { ViolationProposalsForm } from "./violation-proposals-form";
import styles from "./violations.module.css";

/**
 * "Usulan otomatis" for BAM - KI and BAM - Kabid Sisfo: the residents
 * marked Telat or Tidak hadir in Presensi lantai, to tick and schedule as
 * violations, 20 a page.
 */
export function ViolationProposalsPanel({
  proposals,
  params,
  newListId,
  ownStudentId,
}: {
  proposals: ViolationProposals;
  params: StaffViolationParams;
  /** The key of what the form schedules next. */
  newListId: string;
  ownStudentId: string | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Usulan otomatis</h2>
      <p className={styles.sub}>
        Penghuni yang ditandai Telat atau Tidak hadir pada presensi lantai.
        Hanya yang dicentang dan dijadwalkan yang menjadi pelanggaran. Usulan
        ditampilkan sampai {PROPOSAL_DAYS} hari setelah kegiatannya. Yang sudah
        tercatat dari formulir atau berkas BAM, dengan jenis yang sama pada hari
        itu, tidak diusulkan.
      </p>
      {/*
       * Made anew for each page asked for, so a tick or an answer on one is
       * not kept on another. Not for the page shown: that changes when the
       * last rows of the last page are scheduled, and the answer must stay.
       */}
      <ViolationProposalsForm
        key={params.attendancePage}
        newListId={newListId}
        rows={proposals.rows}
        ownStudentId={ownStudentId}
      />
      {proposals.matching > 0 && (
        <ListPager
          page={proposals.page}
          matching={proposals.matching}
          pageSize={VIOLATIONS_PAGE_SIZE}
          noun="usulan"
          keepsPlace
          stepsOnOnePage={false}
          addressOf={(page) =>
            staffViolationsAddress({ ...params, attendancePage: page })
          }
        />
      )}
    </section>
  );
}
