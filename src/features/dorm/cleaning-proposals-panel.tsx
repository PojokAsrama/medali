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
 * "Usulan pembersihan" for BAM - KI and BAM - Kabid Sisfo: the residents
 * who sent the proof of their cleaning late or took no part, to tick and
 * schedule as violations, 20 a page.
 */
export function CleaningProposalsPanel({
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
      <h2 className={shared.heading}>Usulan pembersihan</h2>
      <p className={styles.sub}>
        Penghuni yang bukti pembersihannya terlambat, tidak dikirim, atau yang
        tidak dicentang ikut, di lantai yang saklarnya menyala. Hanya yang
        dicentang dan dijadwalkan yang menjadi pelanggaran. Usulan ditampilkan
        sampai {PROPOSAL_DAYS} hari setelah tugasnya. Yang izinnya disetujui dan
        yang sudah tercatat pada hari itu tidak diusulkan. Penghuni kamar dibaca
        menurut ploting hari ini.
      </p>
      {/* Made anew for each page asked for, as "Usulan otomatis" is. */}
      <ViolationProposalsForm
        key={params.cleaningPage}
        newListId={newListId}
        rows={proposals.rows}
        from="cleaning"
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
            staffViolationsAddress({ ...params, cleaningPage: page })
          }
        />
      )}
    </section>
  );
}
