import type { ScheduleKind } from "@/mental-health/schedule-ids";
import type { OwnSessionSummary } from "@/mental-health/session-view";
import { PageHead } from "@/ui/page-head";
import type { ConsentView } from "./consent-view";
import styles from "./counselling.module.css";
import type { CounsellorStudents } from "./counselling-list-panel";
import { CounsellorFollowUp } from "./counsellor-follow-up";
import type { EvaluationRecap } from "./evaluation-recap";
import { EvaluationRecapPanel } from "./evaluation-recap-panel";
import { OwnConsentBox } from "./own-consent-box";
import { OwnHistoryList } from "./own-history-list";
import { OwnScheduleList } from "./own-schedule-list";
import { OwnSessionSummaryBox } from "./own-session-summary";
import { OwnSharingBox } from "./own-sharing-box";
import type { ReferralList } from "./referral-view";
import { RegisterForm } from "./register-form";
import type { ScheduleFilter } from "./schedule-address";
import { ScheduleNotice } from "./schedule-notice";
import { SchedulePanel } from "./schedule-panel";
import type {
  OwnHistory,
  OwnScheduleView,
  ScheduleBoard,
} from "./schedule-view";
import type { SharingView } from "./sharing-view";
import { WarnBox } from "./warn-box";

/** What Konselor reads first on Konseling, as the prototype words it. */
export const EMERGENCY_TEXT =
  "Bila mahasiswa menunjukkan risiko menyakiti diri atau orang lain, jangan menunggu jadwal konseling. Dampingi mahasiswa, hubungi tim krisis kampus, dan layanan darurat 119.";

/** What the student reads on Konseling, as the prototype words it. */
export const HELP_TEXT =
  "Jika Anda berpikir untuk menyakiti diri atau berada dalam bahaya, jangan menunggu jadwal: hubungi konselor kampus, orang yang Anda percaya, atau layanan darurat 119.";

/** "Jadwal konseling" of Konselor, with the Status and Jenis filters it shows. */
export interface CounsellorSchedules {
  board: ScheduleBoard;
  filter: ScheduleFilter;
  /** The Jenis chosen; none for "Semua jenis". */
  kind: ScheduleKind | null;
}

function CounsellorPart({
  mayManageConsent,
  mayKeepSessions,
  mayShare,
  schedules,
  referrals,
  students,
}: {
  mayManageConsent: boolean;
  mayKeepSessions: boolean;
  mayShare: boolean;
  schedules: CounsellorSchedules | null;
  referrals: ReferralList | null;
  students: CounsellorStudents | null;
}) {
  return (
    <>
      <WarnBox title="Keadaan darurat.">{EMERGENCY_TEXT}</WarnBox>
      <CounsellorFollowUp
        referrals={referrals}
        mayManageConsent={mayManageConsent}
        mayKeepSessions={mayKeepSessions}
        mayShare={mayShare}
        students={students}
      />
      {schedules && (
        <SchedulePanel
          board={schedules.board}
          filter={schedules.filter}
          kind={schedules.kind}
          mayKeepSessions={mayKeepSessions}
        />
      )}
    </>
  );
}

/** What Konseling shows the student of their own. */
export interface OwnCounselling {
  /** Their consent, or null when never asked. */
  consent: ConsentView | null;
  /** Their registration part, or null when they may not register. */
  registration: OwnRegistration | null;
  /** How many sessions they had and the next one; null for none. */
  sessions?: OwnSessionSummary | null;
  /** Their current sharing of counselling data; null for none. */
  sharing?: SharingView | null;
}

/** What a student who may register sees of their own requests. */
export interface OwnRegistration {
  /** Their active requests, the newest first. */
  schedules: OwnScheduleView[];
  /** "Riwayat": their requests that are over, the latest first. */
  history: OwnHistory;
  /** The first day a request may be for: tomorrow on campus. */
  tomorrow: string;
}

function OwnPart({ own }: { own: OwnCounselling }) {
  return (
    <>
      <WarnBox title="Butuh bantuan segera?">{HELP_TEXT}</WarnBox>
      <OwnConsentBox consent={own.consent} />
      <OwnSharingBox sharing={own.sharing ?? null} />
      <OwnSessionSummaryBox summary={own.sessions ?? null} />
      {own.registration && (
        // A new step of Riwayat in the address starts with no message.
        <ScheduleNotice clearOn={String(own.registration.history.shown)}>
          <RegisterForm tomorrow={own.registration.tomorrow} />
          <OwnScheduleList
            schedules={own.registration.schedules}
            tomorrow={own.registration.tomorrow}
          />
          <OwnHistoryList history={own.registration.history} />
        </ScheduleNotice>
      )}
    </>
  );
}

/**
 * Konseling: the part of each role of the account that has one, one
 * under the other. A student who is also Konselor sees their own part
 * first.
 */
export function CounsellingScreen({
  own,
  mayManage,
  mayKeepSessions = false,
  mayShare = false,
  schedules = null,
  referrals = null,
  students = null,
  recap = null,
}: {
  /** Mahasiswa: their consent, the registration and their requests. */
  own: OwnCounselling | null;
  /** Konselor: the emergency notice and "Persetujuan konseling". */
  mayManage: boolean;
  /** Konselor: "Catat sesi" in "Persetujuan konseling". */
  mayKeepSessions?: boolean;
  /** Konselor: "Publikasi data kesehatan mental". */
  mayShare?: boolean;
  /** Konselor: "Jadwal konseling", or null for an account without the right. */
  schedules?: CounsellorSchedules | null;
  /** Konselor: the dorm referrals, or null for an account without the right. */
  referrals?: ReferralList | null;
  /** Konselor: the numbers and "Daftar mahasiswa", or null without the right. */
  students?: CounsellorStudents | null;
  /**
   * Konselor and Kepala Unit: "Rekap Evaluasi Konseling", or null without
   * the right.
   */
  recap?: EvaluationRecap | null;
}) {
  const showsCounsellor =
    mayManage ||
    mayShare ||
    schedules !== null ||
    referrals !== null ||
    students !== null;
  return (
    <>
      <PageHead title="Konseling">
        {own !== null || showsCounsellor
          ? "Daftar konseling secara sukarela, dan pantau jadwal konseling yang ditugaskan kepada Anda. Isi pembicaraan dalam sesi bersifat rahasia antara Anda dan konselor."
          : "Rekap hasil evaluasi penyelenggaraan konseling oleh mahasiswa, tanpa nama."}
      </PageHead>
      <div className={styles.parts}>
        {own && <OwnPart own={own} />}
        {showsCounsellor && (
          <CounsellorPart
            mayManageConsent={mayManage}
            mayKeepSessions={mayKeepSessions}
            mayShare={mayShare}
            schedules={schedules}
            referrals={referrals}
            students={students}
          />
        )}
        {recap && <EvaluationRecapPanel recap={recap} />}
      </div>
    </>
  );
}
