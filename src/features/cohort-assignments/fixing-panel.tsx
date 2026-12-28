import { campusDay } from "@/academic-periods/campus-day";
import shared from "@/ui/data-screen.module.css";
import { FixingForm } from "./fixing-form";
import { ProcessLog } from "./process-log";
import { RegroupFixingForm } from "./regroup-fixing-form";
import type { DraftGroup, StoredAssignment } from "./stored-assignment";

function studentsIn(groups: DraftGroup[]): number {
  let students = 0;
  for (const group of groups) students += group.members.length;
  return students;
}

/**
 * "4. Penetapan", for an account that prepares the penetapan: the decree
 * number, the day the groups start, the buttons and "Riwayat proses".
 * "Berlaku mulai" opens on today until a day is saved. A regrouping asks
 * for its reason instead of a day.
 */
export function FixingPanel({
  assignment,
  isComplete,
  mayFix,
}: {
  assignment: StoredAssignment;
  /** Whether nothing holds the draft back from being submitted and fixed. */
  isComplete: boolean;
  /** Whether the account may fix the penetapan, or only submits it. */
  mayFix: boolean;
}) {
  const { stage, round, version, groups } = assignment;
  const decreeNumber = assignment.decreeNumber ?? "";
  const form = {
    shown: { stage, round, version },
    size: { stage, groups: groups.length, students: studentsIn(groups) },
    isComplete,
    mayFix,
  };
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>4. Penetapan</h2>
      {round > 0 ? (
        <RegroupFixingForm
          {...form}
          start={{ decreeNumber, reason: assignment.reason ?? "" }}
        />
      ) : (
        <FixingForm
          {...form}
          start={{
            decreeNumber,
            effectiveOn: assignment.effectiveOn ?? campusDay(),
          }}
        />
      )}
      <ProcessLog log={assignment.log} />
    </section>
  );
}
