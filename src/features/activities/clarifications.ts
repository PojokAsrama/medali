import { campusDay } from "@/academic-periods/campus-day";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { readClarifiedSchedules } from "./clarification-choices";
import {
  type ClarificationCounts,
  countClarifications,
} from "./clarification-counts";
import {
  type ClarificationList,
  readClarificationList,
} from "./clarification-list";
import type {
  ClarificationFilters,
  ClarificationListParams,
} from "./clarification-list-address";
import { mayDecideClarifications } from "./may-decide-clarifications";
import { countKeptAcceptedAttachments } from "./remove-accepted-attachments";
import type { ScheduleChoice } from "./verification-choices";

/** What the tab "Klarifikasi kehadiran" shows. */
export interface Clarifications {
  /** Every clarification by its status, whatever the filters. */
  counts: ClarificationCounts;
  filters: ClarificationFilters;
  /** The activities of the chosen tahap that have a clarification. */
  choices: ScheduleChoice[];
  /**
   * The page of the cards the address asked for. The list may show an
   * earlier one, when the page asked for holds no card any more.
   */
  askedPage: number;
  list: ClarificationList;
  /** How many accepted attachments are still kept; none where no file storage is. */
  keptAcceptedAttachments: number;
  /** The last day of the running semester, or null while none runs. */
  semesterEndsOn: string | null;
}

/** The filters, with an activity that is not offered counted as not chosen. */
function withOfferedSchedule(
  filters: ClarificationFilters,
  choices: ScheduleChoice[],
): ClarificationFilters {
  const isOffered = choices.some((choice) => choice.id === filters.scheduleId);
  return isOffered ? filters : { ...filters, scheduleId: null };
}

export type ClarificationsAnswer =
  | { kind: "refused" }
  | { kind: "found"; clarifications: Clarifications };

/**
 * The numbers and one page of the clarification cards, for an account
 * that may decide clarifications. Anyone else is refused before anything
 * is read. `keepsFiles` is whether this place has a file storage;
 * `today` the day on campus the running semester is told on.
 */
export async function readClarifications(
  db: Database,
  account: AccountForAccess,
  params: ClarificationListParams,
  keepsFiles: boolean,
  today: string = campusDay(),
): Promise<ClarificationsAnswer> {
  if (!mayDecideClarifications(account)) return { kind: "refused" };
  const { page } = params;
  const choices = await readClarifiedSchedules(db, params.filters.stage);
  const filters = withOfferedSchedule(params.filters, choices);
  const [counts, list, keptAcceptedAttachments, running] = await Promise.all([
    countClarifications(db),
    readClarificationList(db, filters, page, keepsFiles),
    keepsFiles ? countKeptAcceptedAttachments(db) : 0,
    readRunningPeriod(db, today),
  ]);
  return {
    kind: "found",
    clarifications: {
      counts,
      filters,
      choices,
      askedPage: page,
      list,
      keptAcceptedAttachments,
      semesterEndsOn: running?.endsOn ?? null,
    },
  };
}
