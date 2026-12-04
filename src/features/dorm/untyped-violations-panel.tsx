import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import type { UntypedViolations } from "./untyped-violations";
import { UntypedViolationsTable } from "./untyped-violations-table";
import {
  type StaffViolationParams,
  staffViolationsAddress,
} from "./violation-address";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import type { ViolationTypeRow } from "./violation-type-row";
import styles from "./violations.module.css";

/**
 * "Pelanggaran belum berjenis" for BAM - KI and BAM - Kabid Sisfo: the
 * violations recorded before "Jenis pelanggaran" existed, which count 0
 * points until their type is picked, 20 a page.
 */
export function UntypedViolationsPanel({
  untyped,
  types,
  params,
  ownStudentId,
}: {
  untyped: UntypedViolations;
  /** The types that are on. */
  types: ViolationTypeRow[];
  params: StaffViolationParams;
  ownStudentId: string | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Pelanggaran belum berjenis</h2>
      <p className={styles.sub}>
        Pelanggaran yang dicatat sebelum ada daftar jenis pelanggaran bernilai 0
        poin sampai jenisnya dipilih. Jenis hanya dapat dipilih sekali.
      </p>
      {/* Made anew for each page, so an answer shown on one is not kept on another. */}
      <UntypedViolationsTable
        key={untyped.page}
        rows={untyped.rows}
        types={types}
        ownStudentId={ownStudentId}
      />
      {untyped.matching > 0 && (
        <ListPager
          page={untyped.page}
          matching={untyped.matching}
          pageSize={VIOLATIONS_PAGE_SIZE}
          noun="pelanggaran"
          keepsPlace
          stepsOnOnePage={false}
          addressOf={(page) =>
            staffViolationsAddress({ ...params, untypedPage: page })
          }
        />
      )}
    </section>
  );
}
