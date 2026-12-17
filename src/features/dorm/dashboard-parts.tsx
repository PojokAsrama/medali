import type { DormId } from "@/dorms/dorms";
import { residentsByDormOf } from "./activity-audience";
import { DashboardActivities } from "./dashboard-activities";
import { AttendanceBars } from "./dashboard-bars";
import type { DashboardDormChoice } from "./dashboard-dorms";
import type { PhysicalPanel } from "./dashboard-health";
import type { DormMental } from "./dashboard-health-recap";
import { LeavePanel } from "./dashboard-leave-panel";
import { MentalHealthPanel } from "./dashboard-mental-panel";
import { PhysicalHealthPanel } from "./dashboard-physical-panel";
import {
  attendanceOf,
  type DashboardReads,
  linePageOf,
} from "./dashboard-view";

/** Kehadiran kegiatan asrama, once its page of lines is counted. */
export async function ActivitiesPart({
  reads,
  page,
  mayCount,
  dorm,
}: {
  reads: DashboardReads;
  page: number;
  mayCount: boolean;
  dorm: DashboardDormChoice;
}) {
  const [counted, residents] = await Promise.all([
    reads.lines(),
    reads.residents(),
  ]);
  return (
    <DashboardActivities
      activities={linePageOf(counted, page, residents)}
      today={reads.today}
      mayCount={mayCount}
      dorm={dorm}
    />
  );
}

/** Kehadiran per penanggung jawab and per asrama, once they are counted. */
export async function BarsPart({
  reads,
  dorms,
}: {
  reads: DashboardReads;
  dorms: readonly DormId[];
}) {
  const [counted, residents] = await Promise.all([
    reads.lines(),
    reads.residents(),
  ]);
  const { overall, byOrganiser, byDorm } = attendanceOf(counted);
  return (
    <AttendanceBars
      byOrganiser={byOrganiser}
      byDorm={byDorm}
      residents={residentsByDormOf(residents)}
      overall={overall}
      dorms={dorms}
    />
  );
}

/** Perizinan bulan ini and who is out of the dorm, once they are read. */
export async function LeavePart({ reads }: { reads: DashboardReads }) {
  const [monthLeave, out, leave] = await Promise.all([
    reads.monthLeave(),
    reads.out(),
    reads.leave(),
  ]);
  return <LeavePanel byKind={monthLeave} out={out} outCount={leave.out} />;
}

/** Kesehatan jasmani penghuni, once it is read; nothing for an account without the right. */
export async function PhysicalPart({
  read,
  dorms,
}: {
  read: () => Promise<PhysicalPanel | null>;
  dorms: readonly DormId[];
}) {
  const physical = await read();
  if (physical === null) return null;
  return <PhysicalHealthPanel physical={physical} dorms={dorms} />;
}

/** Kesehatan mental penghuni, once it is read; nothing for an account without the right. */
export async function MentalPart({
  read,
}: {
  read: () => Promise<DormMental | null>;
}) {
  const mental = await read();
  if (mental === null) return null;
  return <MentalHealthPanel mental={mental} />;
}
