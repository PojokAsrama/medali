import Link from "next/link";
import { stageName } from "@/academic-periods/stages";
import type { RowLimit } from "@/auth/access";
import { database } from "@/db/database";
import shared from "@/ui/data-screen.module.css";
import { stageAddress } from "./assignment-address";
import type { AssignmentKey } from "./assignment-key";
import { statusAfter } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import { readGroupsToRegroup } from "./old-groups";
import { OldGroupsPanel } from "./old-groups-panel";
import { OneSaveAtATime } from "./one-save";
import { roundTitle } from "./regroup-links";
import { readAssignment } from "./stored-assignment";

function RegroupHead({ stage, round }: AssignmentKey) {
  return (
    <section className={shared.panel}>
      <div className={styles.panelHead}>
        <h2 className={shared.heading}>
          {roundTitle(round)} · tahap {stageName(stage)}
        </h2>
        <Link href={stageAddress(stage)} className={shared.quiet}>
          Kembali ke penetapan
        </Link>
      </div>
    </section>
  );
}

/**
 * One regrouping of a Tahapan in the running period. An account that
 * prepares gets its steps while it is not fixed; any other reads what is
 * saved, as far as the limit lets it.
 */
export async function OpenRegroup({
  assignmentKey,
  limit,
  mayPrepare,
}: {
  assignmentKey: AssignmentKey;
  limit: RowLimit;
  mayPrepare: boolean;
}) {
  const db = database();
  const { stage, round } = assignmentKey;
  const assignment = await readAssignment(db, limit, assignmentKey, mayPrepare);
  const status = assignment?.status ?? null;
  const showsSteps = mayPrepare && statusAfter(status, "form") !== null;
  const groups = showsSteps
    ? await readGroupsToRegroup(db, limit, assignmentKey)
    : [];
  return (
    <OneSaveAtATime key={`${stage} ${round}`}>
      <RegroupHead {...assignmentKey} />
      {showsSteps && (
        <OldGroupsPanel
          shown={{ stage, round, version: assignment?.version ?? 0 }}
          status={status}
          groups={groups}
        />
      )}
    </OneSaveAtATime>
  );
}
