import { type ReactNode, Suspense } from "react";
import type { DormId } from "@/dorms/dorms";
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
import type { DormHealthPanels, HealthShown } from "./dashboard-health";
import { MentalHealthPanel } from "./dashboard-mental-panel";
import { ActivitiesPart, BarsPart, LeavePart } from "./dashboard-parts";
import { PhysicalHealthPanel } from "./dashboard-physical-panel";
import { attendanceOf, type DashboardReads } from "./dashboard-view";
import {
  HealthWaiting,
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

/** The health panels of an account, and their one read. */
export interface DashboardHealth {
  shown: HealthShown;
  read: () => Promise<DormHealthPanels>;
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
  const { shown } = health;
  return (
    <>
      <TabbedHead title="Asrama" tabs={tabs} lede={dashboardLede(dorm)} />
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
      {(shown.physical || shown.mental) && (
        <DashboardPart
          choice={dorm}
          heading="Kesehatan penghuni"
          waiting={<HealthWaiting shown={shown} />}
        >
          <HealthPanels read={health.read} dorms={dorms} />
        </DashboardPart>
      )}
    </>
  );
}

/** The health panels, below the rest, for an account that may see one. */
async function HealthPanels({
  read,
  dorms,
}: {
  read: () => Promise<DormHealthPanels>;
  dorms: readonly DormId[];
}) {
  const { physical, mental } = await read();
  if (physical === null && mental === null) return null;
  return (
    <div className={board.parts}>
      {physical !== null && (
        <PhysicalHealthPanel physical={physical} dorms={dorms} />
      )}
      {mental !== null && <MentalHealthPanel mental={mental} />}
    </div>
  );
}
