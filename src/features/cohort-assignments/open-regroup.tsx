import Link from "next/link";
import { stageName } from "@/academic-periods/stages";
import type { RowLimit } from "@/auth/access";
import { database } from "@/db/database";
import shared from "@/ui/data-screen.module.css";
import { stageAddress } from "./assignment-address";
import type { AssignmentKey } from "./assignment-key";
import { statusAfter } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import { DraftSteps } from "./draft-steps";
import { roundTitle } from "./fix-words";
import { FormingPanel } from "./forming-panel";
import { chosenGroups, readGroupsToRegroup } from "./old-groups";
import { OldGroupsPanel } from "./old-groups-panel";
import { OneSaveAtATime } from "./one-save";
import { SavedGroups } from "./open-cohort";
import { readPlaceableStudents } from "./placeable-students";
import { readRegroupSummary } from "./read-regroup-summary";
import { RegroupSummaryPanel } from "./regroup-summary-panel";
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
  mayFix,
  openGroupId,
}: {
  assignmentKey: AssignmentKey;
  limit: RowLimit;
  mayPrepare: boolean;
  /** Whether the account may fix the regrouping, or only submits it. */
  mayFix: boolean;
  /** The group whose members the address asks to show, if any. */
  openGroupId: string | null;
}) {
  const db = database();
  const { stage, round } = assignmentKey;
  const assignment = await readAssignment(db, limit, assignmentKey, mayPrepare);
  const status = assignment?.status ?? null;
  const showsSteps = mayPrepare && statusAfter(status, "form") !== null;
  const groups = showsSteps
    ? await readGroupsToRegroup(db, limit, assignmentKey)
    : [];
  const placeable = showsSteps
    ? await readPlaceableStudents(db, limit, assignmentKey)
    : null;
  // Without a chosen group there is nothing to form or to fix.
  const isStarted = chosenGroups(groups).length > 0;
  const formed = assignment && assignment.groups.length > 0 ? assignment : null;
  const summary =
    formed && showsSteps
      ? await readRegroupSummary(
          db,
          assignmentKey.periodId,
          chosenGroups(groups),
          formed.groups,
        )
      : null;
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
      {assignment && placeable && isStarted && (
        <FormingPanel
          stage={stage}
          round={round}
          version={assignment.version}
          status={formed ? status : null}
        />
      )}
      {formed && placeable && isStarted && (
        <DraftSteps
          assignmentKey={assignmentKey}
          assignment={formed}
          {...placeable}
          mayFix={mayFix}
          openGroupId={openGroupId}
        >
          {summary && <RegroupSummaryPanel summary={summary} />}
        </DraftSteps>
      )}
      {formed && !showsSteps && (
        <SavedGroups
          assignment={formed}
          mayPrepare={mayPrepare}
          mayFix={mayFix}
          openGroupId={openGroupId}
        />
      )}
    </OneSaveAtATime>
  );
}
