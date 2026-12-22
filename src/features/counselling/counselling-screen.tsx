import type { OwnSessionSummary } from "@/mental-health/session-view";
import { PageHead } from "@/ui/page-head";
import type { ConsentView } from "./consent-view";
import styles from "./counselling.module.css";
import type { DutyChoice } from "./duty-view";
import { OwnConsentBox } from "./own-consent-box";
import { OwnHistoryList } from "./own-history-list";
import { OwnScheduleList } from "./own-schedule-list";
import { OwnSessionSummaryBox } from "./own-session-summary";
import { OwnSharingBox } from "./own-sharing-box";
import { RegisterForm } from "./register-form";
import { ScheduleNotice } from "./schedule-notice";
import type { OwnHistory, OwnScheduleView } from "./schedule-view";
import type { SharingView } from "./sharing-view";
import { WarnBox } from "./warn-box";

/** What Konselor reads first on Konseling, as the prototype words it. */
export const EMERGENCY_TEXT =
  "Bila mahasiswa menunjukkan risiko menyakiti diri atau orang lain, jangan menunggu jadwal konseling. Dampingi mahasiswa, hubungi tim krisis kampus, dan layanan darurat 119.";

/** What the student reads on Konseling, as the prototype words it. */
export const HELP_TEXT =
  "Jika Anda berpikir untuk menyakiti diri atau berada dalam bahaya, jangan menunggu jadwal: hubungi konselor kampus, orang yang Anda percaya, atau layanan darurat 119.";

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
  /** The Konselor on duty on some weekday, to pick when registering. */
  counsellors?: DutyChoice[];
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
          <RegisterForm
            tomorrow={own.registration.tomorrow}
            counsellors={own.registration.counsellors ?? []}
          />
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

/** Konseling of the student: their own part, with no tabs. */
export function CounsellingScreen({ own }: { own: OwnCounselling }) {
  return (
    <>
      <PageHead title="Konseling">
        Daftar konseling secara sukarela, dan pantau jadwal konseling yang
        ditugaskan kepada Anda. Isi pembicaraan dalam sesi bersifat rahasia
        antara Anda dan konselor.
      </PageHead>
      <div className={styles.parts}>
        <OwnPart own={own} />
      </div>
    </>
  );
}
