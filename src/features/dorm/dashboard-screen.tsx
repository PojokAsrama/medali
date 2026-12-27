import { type ReactNode, Suspense } from "react";
import type { DormId } from "@/dorms/dorms";
import { BamProfilePreview } from "@/features/dorm-look/bam-profile-preview";
import { NumberCard, NumberCards } from "@/ui/number-cards";
import { PartFault } from "@/ui/part-fault";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import { residentsByDormOf } from "./activity-audience";
import { attendanceRate, rateWords } from "./attendance-rate";
import board from "./dashboard.module.css";
import { DormChoiceField } from "./dashboard-dorm-choice";
import {
  type DashboardDormChoice,
  dashboardLede,
  dormsOfChoice,
} from "./dashboard-dorms";
import type { PhysicalPanel } from "./dashboard-health";
import type { DormMental } from "./dashboard-health-recap";
import {
  ActivitiesPart,
  BarsPart,
  LeavePart,
  MentalPart,
  PhysicalPart,
} from "./dashboard-parts";
import { attendanceOf, type DashboardReads } from "./dashboard-view";
import {
  NUMBER_LABELS,
  NumbersWaiting,
  PanelWaiting,
} from "./dashboard-waiting";
import {
  attendanceNote,
  outNote,
  residentsNote,
  totalResidents,
} from "./dashboard-words";

/** The four numbers at the top, once the reads they count from are done. */
async function DashboardNumbers({
  reads,
  dorms,
}: {
  reads: DashboardReads;
  dorms: readonly DormId[];
}) {
  const [groups, leave, counted] = await Promise.all([
    reads.residents(),
    reads.leave(),
    reads.lines(),
  ]);
  const residents = residentsByDormOf(groups);
  const { overall } = attendanceOf(counted);
  const { present, absent } = overall.attendance;
  return (
    <NumberCards>
      <NumberCard
        label={NUMBER_LABELS.residents}
        amount={totalResidents(residents)}
        note={residentsNote(residents, dorms)}
      />
      <NumberCard
        label={NUMBER_LABELS.out}
        amount={leave.out}
        note={outNote(leave.outLate)}
      />
      <NumberCard
        label={NUMBER_LABELS.waiting}
        amount={leave.waiting}
        note="pengajuan"
      />
      <NumberCard
        label={NUMBER_LABELS.attendance}
        amount={rateWords(attendanceRate(present, present + absent))}
        note={attendanceNote(overall)}
      />
    </NumberCards>
  );
}

/**
 * One part of Dashboard asrama: its placeholder until its numbers are
 * ready, and its own message when it fails, so the other parts still
 * show. It starts again from its placeholder for each `choice`, so no
 * number of an earlier Asrama choice stays on screen while the new one
 * loads.
 */
export function DashboardPart({
  choice,
  heading,
  waiting,
  children,
}: {
  choice: string;
  /** What the part is called in its message when it fails. */
  heading: string;
  waiting: ReactNode;
  children: ReactNode;
}) {
  return (
    <PartFault key={choice} heading={heading}>
      <Suspense fallback={waiting}>{children}</Suspense>
    </PartFault>
  );
}

/** The reads of the health panels of an account, null for one it may not see. */
export interface DashboardHealth {
  physical: (() => Promise<PhysicalPanel | null>) | null;
  mental: (() => Promise<DormMental | null>) | null;
}

/**
 * Dashboard asrama: how the chosen dorms are doing today, among the
 * students the account may see. Nobody changes anything here. The
 * title, the tabs and the Asrama choice show at once, and each part
 * follows when its own numbers are ready.
 */
export function DashboardScreen({
  tabs,
  dorm,
  page,
  reads,
  health,
  mayCount,
}: {
  tabs: TabLinksProps;
  /** The Asrama choice the numbers are counted for. */
  dorm: DashboardDormChoice;
  /** The page of Kehadiran kegiatan asked for. */
  page: number;
  reads: DashboardReads;
  health: DashboardHealth;
  /** Whether the account counts the attendance, for the link of a row. */
  mayCount: boolean;
}) {
  const dorms = dormsOfChoice(dorm);
  return (
    <>
      <TabbedHead title="Asrama" tabs={tabs} lede={dashboardLede(dorm)} />
      <BamProfilePreview />
      <DormChoiceField chosen={dorm} />
      <DashboardPart
        choice={dorm}
        heading="Angka ringkasan asrama"
        waiting={<NumbersWaiting />}
      >
        <DashboardNumbers reads={reads} dorms={dorms} />
      </DashboardPart>
      <DashboardPart
        choice={`${dorm}:${page}`}
        heading="Kehadiran kegiatan asrama"
        waiting={
          <PanelWaiting
            heading="Kehadiran kegiatan asrama"
            sub="Hari ini dan 7 hari terakhir"
            tall
          />
        }
      >
        <ActivitiesPart
          reads={reads}
          page={page}
          mayCount={mayCount}
          dorm={dorm}
        />
      </DashboardPart>
      <div className={board.parts}>
        <DashboardPart
          choice={dorm}
          heading="Kehadiran per penanggung jawab"
          waiting={<PanelWaiting heading="Kehadiran per penanggung jawab" />}
        >
          <BarsPart reads={reads} dorms={dorms} />
        </DashboardPart>
        <DashboardPart
          choice={dorm}
          heading="Perizinan bulan ini"
          waiting={<PanelWaiting heading="Perizinan bulan ini" />}
        >
          <LeavePart reads={reads} />
        </DashboardPart>
      </div>
      <HealthPanels health={health} dorm={dorm} dorms={dorms} />
    </>
  );
}

const PHYSICAL_HEADING = "Kesehatan jasmani penghuni";
const MENTAL_HEADING = "Kesehatan mental penghuni";

/**
 * The health panels, below the rest, for an account that may see one:
 * each a part of its own, so one that fails leaves the other shown.
 */
export function HealthPanels({
  health,
  dorm,
  dorms,
}: {
  health: DashboardHealth;
  dorm: DashboardDormChoice;
  dorms: readonly DormId[];
}) {
  const { physical, mental } = health;
  if (physical === null && mental === null) return null;
  return (
    <div className={board.parts}>
      {physical !== null && (
        <DashboardPart
          choice={dorm}
          heading={PHYSICAL_HEADING}
          waiting={<PanelWaiting heading={PHYSICAL_HEADING} />}
        >
          <PhysicalPart read={physical} dorms={dorms} />
        </DashboardPart>
      )}
      {mental !== null && (
        <DashboardPart
          choice={dorm}
          heading={MENTAL_HEADING}
          waiting={<PanelWaiting heading={MENTAL_HEADING} sub="rekap anonim" />}
        >
          <MentalPart read={mental} />
        </DashboardPart>
      )}
    </div>
  );
}
