import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { RowLimit } from "@/auth/access";
import { database } from "@/db/database";
import shared from "@/ui/data-screen.module.css";
import { MentorsHead } from "@/ui/mentors-head";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabNote } from "@/ui/tabbed-head";
import styles from "./cohort-assignments.module.css";
import { listStages } from "./cohort-list";
import { chosenStage } from "./cohort-rows";
import { StageTable } from "./cohort-table";
import { FlowPanel } from "./flow-panel";
import { OpenCohort } from "./open-cohort";

/** What the tab says while no academic period runs. */
export const NO_PERIOD_WORDS =
  "Belum ada periode akademik berjalan. Penetapan baru bisa dimulai setelah periode akademik ditambahkan.";

/**
 * The tab "Penetapan angkatan baru": the four Tahapan, each with its
 * penetapan of the academic period that runs today, and the one chosen.
 * While no period runs it says so, and nothing can be started.
 */
export async function AssignmentScreen({
  tabs,
  limit,
  mayPrepare,
  mayFix,
  askedStage,
  askedGroupId,
}: {
  tabs: TabLinksProps;
  /** Which penetapan rows the account that opened the tab may see. */
  limit: RowLimit;
  /** Whether the account may form groups, or only reads. */
  mayPrepare: boolean;
  /** Whether the account may fix a penetapan and cancel a fixed one. */
  mayFix: boolean;
  /** The Tahapan the address asks for, if any. */
  askedStage: number | null;
  /** The group whose members the address asks to show, if any. */
  askedGroupId: string | null;
}) {
  const db = database();
  const period = await readRunningPeriod(db);
  const rows = period ? await listStages(db, limit, period.id) : [];
  const chosen = chosenStage(rows, askedStage);
  return (
    <>
      <MentorsHead tabs={tabs}>
        {!mayPrepare && (
          <TabNote>
            Penetapan pengasuh dilakukan oleh Kepala Unit dan Pegawai UPK.
          </TabNote>
        )}
      </MentorsHead>
      <div className={styles.pair}>
        <section className={shared.panel}>
          <h2 className={shared.heading}>Tahapan</h2>
          {period ? (
            <StageTable rows={rows} chosenStage={chosen?.stage ?? null} />
          ) : (
            <p className={shared.empty}>{NO_PERIOD_WORDS}</p>
          )}
        </section>
        <FlowPanel />
      </div>
      {period && chosen && (
        <OpenCohort
          assignmentKey={{ stage: chosen.stage, periodId: period.id }}
          limit={limit}
          mayPrepare={mayPrepare}
          mayFix={mayFix}
          openGroupId={askedGroupId}
        />
      )}
    </>
  );
}
