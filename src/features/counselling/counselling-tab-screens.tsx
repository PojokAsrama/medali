import type { ReactNode } from "react";
import type { ScheduleKind } from "@/mental-health/schedule-ids";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import type { ConsentPick } from "./consent-picks";
import styles from "./counselling.module.css";
import type { CounsellorStudents } from "./counselling-list-panel";
import { EMERGENCY_TEXT } from "./counselling-screen";
import { CounsellingTasksPanels } from "./counselling-tasks-panels";
import type { ScheduleTasks } from "./counselling-tasks-view";
import { CounsellorFollowUp } from "./counsellor-follow-up";
import { DutyPanel } from "./duty-panel";
import type { DutyList } from "./duty-view";
import type { EvaluationRecap } from "./evaluation-recap";
import { EvaluationRecapPanel } from "./evaluation-recap-panel";
import { MonthCalendarPanel } from "./month-calendar-panel";
import type { CalendarMonth } from "./month-calendar-view";
import { PublishedPanel } from "./published-panel";
import type { PublishedList } from "./published-view";
import { ReferralPanel } from "./referral-panel";
import type { ReferralList } from "./referral-view";
import type { ScheduleFilter } from "./schedule-address";
import { type AloneSchedule, SchedulePanel } from "./schedule-panel";
import type { ScheduleBoard } from "./schedule-view";
import { WarnBox } from "./warn-box";

/** What each tab of Konseling says under the row of tabs. */
export const TAB_LEDES = {
  tasks:
    "Ringkasan pengajuan konseling dan hal-hal yang menunggu tindakan Anda.",
  calendar:
    "Rujukan dari asrama dan jadwal konseling yang perlu ditindaklanjuti.",
  students:
    "Persetujuan, sesi, dan publikasi data setiap mahasiswa yang ditangani konselor. Isi sesi bersifat rahasia.",
  published:
    "Mahasiswa yang data kesehatan mentalnya sedang dipublikasikan, dengan persetujuan mahasiswa.",
  evaluation:
    "Rekap hasil evaluasi penyelenggaraan konseling oleh mahasiswa, tanpa nama.",
  settings: "Hari bertugas setiap konselor, Senin sampai Jumat.",
} as const;

/** A tab of Konseling: the title, the row of tabs, its description, its parts. */
export function CounsellingTab({
  tabs,
  lede,
  children,
}: {
  tabs: TabLinksProps;
  lede: string;
  children: ReactNode;
}) {
  return (
    <>
      <TabbedHead title="Konseling" tabs={tabs} lede={lede} />
      <div className={styles.parts}>{children}</div>
    </>
  );
}

function EmergencyNotice() {
  return <WarnBox title="Keadaan darurat.">{EMERGENCY_TEXT}</WarnBox>;
}

/** The tab "Tugas Saya": the numbers, then each part that waits. */
export function TasksTab({
  tabs,
  schedules,
  referrals,
}: {
  tabs: TabLinksProps;
  schedules: ScheduleTasks | null;
  /** The dorm referrals not followed up yet. */
  referrals: ReferralList | null;
}) {
  return (
    <CounsellingTab tabs={tabs} lede={TAB_LEDES.tasks}>
      {schedules && referrals && (
        <CounsellingTasksPanels schedules={schedules} referrals={referrals} />
      )}
    </CounsellingTab>
  );
}

/** "Jadwal konseling" of Konselor, with the Status and Jenis filters it shows. */
export interface CounsellorSchedules {
  board: ScheduleBoard;
  filter: ScheduleFilter;
  /** The Jenis chosen; none for "Semua jenis". */
  kind: ScheduleKind | null;
  /** The one request a mark of the calendar asked for; none when left out. */
  alone?: AloneSchedule | null;
}

/**
 * The tab "Kalender": the emergency notice, the dorm referrals,
 * "Kalender konseling" and "Jadwal konseling", each only for an account
 * with its own right.
 */
export function CalendarTab({
  tabs,
  referrals,
  schedules,
  calendar = null,
  mayFollowUp,
  mayKeepSessions,
}: {
  tabs: TabLinksProps;
  referrals: ReferralList | null;
  schedules: CounsellorSchedules | null;
  /** "Kalender konseling", of Konselor only; none when left out. */
  calendar?: CalendarMonth | null;
  /** "Tindak lanjuti" of a referral. */
  mayFollowUp: boolean;
  mayKeepSessions: boolean;
}) {
  return (
    <CounsellingTab tabs={tabs} lede={TAB_LEDES.calendar}>
      <EmergencyNotice />
      {referrals && (
        <ReferralPanel list={referrals} mayFollowUp={mayFollowUp} />
      )}
      {calendar && <MonthCalendarPanel calendar={calendar} />}
      {schedules && (
        <SchedulePanel
          board={schedules.board}
          filter={schedules.filter}
          kind={schedules.kind}
          mayKeepSessions={mayKeepSessions}
          alone={schedules.alone ?? null}
        />
      )}
    </CounsellingTab>
  );
}

/**
 * The tab "Daftar Mahasiswa": the emergency notice, "Persetujuan
 * konseling", "Publikasi data kesehatan mental" and "Daftar mahasiswa",
 * with the student another tab asked for picked.
 */
export function StudentsTab({
  tabs,
  mayManageConsent,
  mayKeepSessions,
  mayShare,
  students,
  asked,
}: {
  tabs: TabLinksProps;
  mayManageConsent: boolean;
  mayKeepSessions: boolean;
  mayShare: boolean;
  students: CounsellorStudents | null;
  asked: ConsentPick | null;
}) {
  return (
    <CounsellingTab tabs={tabs} lede={TAB_LEDES.students}>
      <EmergencyNotice />
      <CounsellorFollowUp
        mayManageConsent={mayManageConsent}
        mayKeepSessions={mayKeepSessions}
        mayShare={mayShare}
        students={students}
        asked={asked}
      />
    </CounsellingTab>
  );
}

/** The tab "Publikasi Kesehatan Mental": "Daftar Mahasiswa yang Dipublikasikan". */
export function PublishedTab({
  tabs,
  list,
}: {
  tabs: TabLinksProps;
  list: PublishedList | null;
}) {
  return (
    <CounsellingTab tabs={tabs} lede={TAB_LEDES.published}>
      {list && <PublishedPanel list={list} />}
    </CounsellingTab>
  );
}

/** The tab "Evaluasi": "Rekap Evaluasi Konseling". */
export function EvaluationTab({
  tabs,
  recap,
}: {
  tabs: TabLinksProps;
  recap: EvaluationRecap | null;
}) {
  return (
    <CounsellingTab tabs={tabs} lede={TAB_LEDES.evaluation}>
      {recap && <EvaluationRecapPanel recap={recap} />}
    </CounsellingTab>
  );
}

/** The tab "Pengaturan": "Konselor yang bertugas". */
export function SettingsTab({
  tabs,
  list,
}: {
  tabs: TabLinksProps;
  list: DutyList | null;
}) {
  return (
    <CounsellingTab tabs={tabs} lede={TAB_LEDES.settings}>
      {list && <DutyPanel list={list} />}
    </CounsellingTab>
  );
}
