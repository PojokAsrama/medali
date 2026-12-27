"use client";

import { useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { ExtendLeaveForm } from "./extend-leave-form";
import { type ExtensionReach, offersExtension } from "./extension-rules";
import styles from "./leave.module.css";
import {
  decideLeaveAction,
  reviewLeaveAction,
  reviewSickLeaveAction,
} from "./leave-actions";
import type {
  ExtendAnswer,
  LeaveCard,
  RecommendationWords,
} from "./leave-card";
import { LeaveCardView } from "./leave-card-view";
import { DECISION_NOTE_MAX_LENGTH, type LeaveReviewer } from "./leave-ids";
import type { ReviewAnswer } from "./leave-messages";
import { PHOTOS_REMOVED, removedAfterWords } from "./leave-pictures";
import { reviewerFor } from "./leave-review";
import { isOwnRecord } from "./own-record";
import { OwnRecordNote } from "./own-record-note";
import { RecordReturnForm } from "./record-return-form";
import { ReportPhotos } from "./report-photos";
import { ReturnDecide } from "./return-decide";
import type { DecidedStatus } from "./return-messages";
import { ReturnReportView } from "./return-report-view";
import { needsReturn } from "./return-rules";

/** What the signed-in account may do on the cards. */
export interface LeaveRights {
  /** Approve and reject requests: Pengelola Asrama. */
  decide: boolean;
  /** Verify and reject reports of a return: BAM - BPHK. */
  verify: boolean;
  /** Approve and reject reports of a return: BAM - KI. */
  check: boolean;
  /** Validate and reject reports BAM verified: Pengelola Asrama. */
  validate: boolean;
  /** Record a return directly: Pengelola Asrama and BAM - BPHK. */
  record: boolean;
  /** See the photos of leaving and of a return: every role that sees leave; BAM - KI by `check`, the photo of a return once one is reported. */
  photos: boolean;
  /** Who the account reviews requests that wait as: BAM - KI. */
  reviewers: LeaveReviewer[];
  /** Whose return time the account makes later: every leave for BAM - KI and BAM - Kabid Sisfo, sick leave for BAM - Kesehatan. */
  extend: ExtensionReach;
}

/** What a decision or a review made of a request kept on its card here. */
type LeaveDone = "approved" | "rejected" | "recommended";

/** The buttons beside Catatan: those of Pengelola Asrama, or of a reviewer. */
const CHOICES = {
  decide: [
    { value: "approve", label: "Setujui", made: "approved" },
    { value: "reject", label: "Tolak", made: "rejected" },
  ],
  review: [
    { value: "recommend", label: "Rekomendasikan", made: "recommended" },
    { value: "reject", label: "Tolak", made: "rejected" },
  ],
  reviewSick: [
    { value: "recommend", label: "Rekomendasikan", made: "recommended" },
    { value: "reject", label: "Tolak", made: "rejected" },
  ],
} as const;

/** BAM - KI and BAM - Kesehatan each review through their own right. */
const SENDS = {
  decide: decideLeaveAction,
  review: reviewLeaveAction,
  reviewSick: reviewSickLeaveAction,
};

/** What the server answered to the last decision made on a card. */
interface Answer<Status> {
  state: FormState;
  /** What the decision made the request or report, when it was kept. */
  decided: Status | null;
  /** The request's recommendations after one was kept here; null otherwise. */
  recommendations?: RecommendationWords[] | null;
}

/**
 * Catatan with "Setujui" and "Tolak" of Pengelola Asrama, or with
 * "Rekomendasikan" and "Tolak" of a reviewer, on a card that waits.
 */
function LeaveDecide({
  id,
  mode,
  onAnswer,
}: {
  id: string;
  mode: keyof typeof CHOICES;
  onAnswer: (answer: Answer<LeaveDone>) => void;
}) {
  const [note, setNote] = useState("");
  const [pending, startSending] = useTransition();
  const [first, second] = CHOICES[mode];

  function send(choice: (typeof CHOICES)[typeof mode][number]) {
    startSending(async () => {
      const state = await sentOr(
        () => SENDS[mode](id, choice.value, note),
        refusedSave,
      );
      // Only a kept recommendation answers with the request's recommendations.
      const { recommendations = null } = state as Partial<ReviewAnswer>;
      onAnswer({
        state,
        decided: state.done ? choice.made : null,
        recommendations,
      });
    });
  }

  return (
    <div className={styles.decide}>
      <input
        className={shared.input}
        aria-label="Catatan"
        placeholder="Catatan (wajib bila ditolak)"
        maxLength={DECISION_NOTE_MAX_LENGTH}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <button
        type="button"
        className={shared.button}
        disabled={pending}
        onClick={() => send(first)}
      >
        {first.label}
      </button>
      <button
        type="button"
        className={shared.quiet}
        disabled={pending}
        onClick={() => send(second)}
      >
        {second.label}
      </button>
    </div>
  );
}

/** What "Catat sudah kembali" answered, with the time it sent. */
interface RecordAnswer {
  state: FormState;
  time: string;
}

/** What was kept of the decisions made on a card here. */
export interface DoneHere {
  leave: LeaveDone | null;
  report: DecidedStatus | null;
  /** The time "Catat sudah kembali" kept, as a time on campus, or null. */
  recordedAt: string | null;
  /** The request's recommendations once one was kept here; null otherwise. */
  recommendations: RecommendationWords[] | null;
}

/**
 * The card as the decisions made on it here left it: a decided request
 * has its new status and no warning, a recommended one its
 * recommendations, a decided report its new status,
 * and leave whose report was validated or whose return was recorded is
 * Selesai, and no longer out. Pictures the server removed with what was done
 * here are gone from it.
 */
export function cardAfter(card: LeaveCard, done: DoneHere): LeaveCard {
  let shown = card;
  if (done.leave === "approved" || done.leave === "rejected") {
    shown = { ...shown, status: done.leave, warnings: [] };
  }
  if (done.recommendations !== null) {
    shown = { ...shown, recommendations: done.recommendations };
  }
  if (done.report !== null && shown.report !== null) {
    shown = { ...shown, report: { ...shown.report, status: done.report } };
  }
  if (done.report === "validated" || done.recordedAt !== null) {
    shown = { ...shown, status: "completed", isOut: false };
  }
  return withoutRemovedPictures(shown, done);
}

/** Whether the return kept here was on time, by the same rule as "Tepat waktu". */
function isOnTimeHere(card: LeaveCard, done: DoneHere): boolean {
  if (done.recordedAt !== null) return done.recordedAt <= card.endsAt;
  if (done.report !== "validated" || card.report === null) return false;
  return !card.report.timeliness.late;
}

function hasPhotos(card: LeaveCard): boolean {
  return Boolean(card.departure?.hasPhoto || card.report?.hasPhoto);
}

/**
 * The card without the pictures the server removed with what was done
 * here: the picture of a request once it is decided, and the photos of
 * an on-time return.
 */
function withoutRemovedPictures(card: LeaveCard, done: DoneHere): LeaveCard {
  let shown = card;
  const isDecided = done.leave === "approved" || done.leave === "rejected";
  if (isDecided && shown.attachment !== null) {
    shown = {
      ...shown,
      attachment: null,
      attachmentRemoved: removedAfterWords(shown.status),
    };
  }
  if (isOnTimeHere(shown, done) && hasPhotos(shown)) {
    shown = { ...shown, photosRemoved: PHOTOS_REMOVED };
  }
  return shown;
}

/**
 * Whether a card offers "Rekomendasikan" and "Tolak" of a reviewer: on a
 * request that waits, of a kind the account reviews, until the
 * account's role recommended it, there or here.
 */
function reviewsHere(
  card: LeaveCard,
  reviewers: readonly LeaveReviewer[],
  doneHere: LeaveDone | null,
): boolean {
  if (card.status !== "submitted" || doneHere === "recommended") return false;
  const reviewer = reviewerFor(reviewers, card);
  if (reviewer === null) return false;
  return !card.recommendations.some((each) => each.reviewer === reviewer);
}

/** What a card offers to do with its report of a return, by who looks. */
function ReportChecks({
  card,
  rights,
  isOwn,
  onAnswer,
}: {
  card: LeaveCard;
  rights: LeaveRights;
  isOwn: boolean;
  onAnswer: (answer: Answer<DecidedStatus>) => void;
}) {
  const status = card.report?.status;
  const reportId = card.report?.id;
  if (reportId === undefined) return null;
  const answer = (state: FormState, decided: DecidedStatus | null) =>
    onAnswer({ state, decided });
  if ((rights.verify || rights.check) && status === "waiting") {
    if (isOwn) return <OwnRecordNote />;
    return (
      <ReturnDecide
        reportId={reportId}
        check={rights.verify ? "verify" : "check"}
        onAnswer={answer}
      />
    );
  }
  if (rights.validate && status === "verified") {
    return (
      <ReturnDecide reportId={reportId} check="validate" onAnswer={answer} />
    );
  }
  if (rights.validate && status === "waiting") {
    return (
      <p className={styles.quietLine}>
        Menunggu verifikasi Badan Asrama Mahasiswa.
      </p>
    );
  }
  return null;
}

/** What a card offers on leave that is out: "Catat sudah kembali", or not on the account's own. */
function RecordReturn({
  card,
  isOwn,
  asOf,
  onAnswer,
}: {
  card: LeaveCard;
  isOwn: boolean;
  asOf: string;
  onAnswer: (answer: FormState, time: string) => void;
}) {
  if (isOwn) return <OwnRecordNote />;
  return (
    <RecordReturnForm
      leaveId={card.id}
      end={card.end}
      isLate={card.isLate}
      asOf={asOf}
      onAnswer={onAnswer}
    />
  );
}

/** Approved Izin pesiar and Izin khusus show Keluar and Masuk, before and after the return. */
export function showsReportPhotos(card: LeaveCard): boolean {
  if (!needsReturn(card.kind)) return false;
  return card.status === "approved" || card.status === "completed";
}

/** Whether the account sees Keluar and Masuk: every role that sees leave, and BAM - KI. */
function seesReportPhotos(card: LeaveCard, rights: LeaveRights): boolean {
  if (!showsReportPhotos(card)) return false;
  return rights.photos || rights.check;
}

function LeaveCardItem({
  card: cardRead,
  rights,
  ownStudentId,
  asOf,
}: {
  card: LeaveCard;
  rights: LeaveRights;
  ownStudentId: string | null;
  asOf: string;
}) {
  // An extension answers with the card as it is then, new time and all.
  const [extendAnswer, setExtendAnswer] = useState<ExtendAnswer | null>(null);
  const [card, setCard] = useState(cardRead);
  const isOwn = isOwnRecord(ownStudentId, card.studentId);
  const [leaveAnswer, setLeaveAnswer] = useState<Answer<LeaveDone> | null>(
    null,
  );
  const [reportAnswer, setReportAnswer] =
    useState<Answer<DecidedStatus> | null>(null);
  const [recordAnswer, setRecordAnswer] = useState<RecordAnswer | null>(null);
  const shown = cardAfter(card, {
    leave: leaveAnswer?.decided ?? null,
    report: reportAnswer?.decided ?? null,
    recordedAt: recordAnswer?.state.done ? recordAnswer.time : null,
    recommendations: leaveAnswer?.recommendations ?? null,
  });
  return (
    <LeaveCardView card={shown}>
      {rights.decide && shown.status === "submitted" && (
        <LeaveDecide id={card.id} mode="decide" onAnswer={setLeaveAnswer} />
      )}
      {reviewsHere(shown, rights.reviewers, leaveAnswer?.decided ?? null) &&
        (isOwn ? (
          <OwnRecordNote />
        ) : (
          <LeaveDecide
            id={card.id}
            mode={
              reviewerFor(rights.reviewers, shown) === "health"
                ? "reviewSick"
                : "review"
            }
            onAnswer={setLeaveAnswer}
          />
        ))}
      {leaveAnswer && <FormMessage state={leaveAnswer.state} />}
      {seesReportPhotos(shown, rights) && <ReportPhotos card={shown} />}
      {rights.record && shown.isOut && (
        <RecordReturn
          card={card}
          isOwn={isOwn}
          asOf={asOf}
          onAnswer={(state, time) => setRecordAnswer({ state, time })}
        />
      )}
      {recordAnswer && <FormMessage state={recordAnswer.state} />}
      {!isOwn && offersExtension(rights.extend, shown) && (
        <ExtendLeaveForm
          card={shown}
          onlySick={rights.extend === "sick"}
          onAnswer={(answer) => {
            setExtendAnswer(answer);
            if (answer.card === null) return;
            // The new card holds what was decided here before, and since.
            setCard(answer.card);
            setLeaveAnswer(null);
            setReportAnswer(null);
          }}
        />
      )}
      {extendAnswer && <FormMessage state={extendAnswer} />}
      {shown.report && (
        <ReturnReportView report={shown.report}>
          <ReportChecks
            card={shown}
            rights={rights}
            isOwn={isOwn}
            onAnswer={setReportAnswer}
          />
          {reportAnswer && <FormMessage state={reportAnswer.state} />}
        </ReturnReportView>
      )}
    </LeaveCardView>
  );
}

/**
 * The request cards of one page, as they were read when the page opened:
 * a card decided here stays in its place with its new status and the
 * answer under it, also once the list it came from no longer holds it.
 * A card that waits offers Catatan, "Setujui" and "Tolak" to an account
 * that may decide, Catatan, "Rekomendasikan" and "Tolak" to a reviewer
 * until its role recommended it, but not on its own request, approved Izin pesiar and Izin khusus their photos of
 * leaving and of a return side by side, and a report of a return the
 * checks of the account's roles, and approved leave "Perpanjang jam
 * kembali", except on the account's own leave. It
 * is made anew for each address.
 */
export function LeaveCards({
  cards,
  rights,
  ownStudentId,
  asOf,
  emptyWords,
}: {
  cards: LeaveCard[];
  rights: LeaveRights;
  /** The student the account belongs to, or null. */
  ownStudentId: string | null;
  /** The moment the page was read, as a time on campus. */
  asOf: string;
  /** What is said when there is no card to show. */
  emptyWords: string;
}) {
  const [shown] = useState(cards);

  if (shown.length === 0) return <p className={shared.empty}>{emptyWords}</p>;
  return (
    <ul className={styles.cards}>
      {shown.map((card) => (
        <LeaveCardItem
          key={card.id}
          card={card}
          rights={rights}
          ownStudentId={ownStudentId}
          asOf={asOf}
        />
      ))}
    </ul>
  );
}
