"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import type { SentFile } from "@/files/file-check";
import { fileStorage } from "@/files/file-storage";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { askLeave, type SentLeaveRequest } from "./ask-leave";
import { cancelLeave } from "./cancel-leave";
import { checkReturn } from "./check-return";
import { decideLeave } from "./decide-leave";
import { validateReturn, verifyReturn } from "./decide-return";
import { describeLeave } from "./describe-leave";
import { extendLeave } from "./extend-leave";
import { LEAVE_ADDRESS } from "./leave-address";
import type { ExtendAnswer } from "./leave-card";
import { ATTACHMENT_FIELD } from "./leave-draft";
import { readLeaveCard } from "./leave-list";
import {
  type Decided,
  type DecisionAnswer,
  keptDecision,
  type ReviewAnswer,
  refusedDecision,
} from "./leave-messages";
import type { LeaveNote } from "./leave-note";
import { leaveAttachmentReach, leaveBoardReach } from "./leave-reach";
import { KIND_WORDS } from "./leave-words";
import { readRecommendations } from "./recommendation-store";
import { recordReturn } from "./record-return";
import { type DecidedStatus, REPORT_DECIDED_WORDS } from "./return-messages";
import {
  DEPARTURE_PHOTO_FILE_NAME,
  RETURN_PHOTO_FILE_NAME,
} from "./return-photo";
import { reviewLeave } from "./review-leave";
import { sendDepartureReport } from "./send-departure-report";
import { sendReturnReport } from "./send-return-report";
import { sentCameraPhoto } from "./sent-camera-photo";

/**
 * The signed-in account when it may ask for leave. Any other is refused
 * before anything of what it sent is read.
 */
async function resident(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "ask_dorm_leave")) forbidden();
  return account;
}

/** The signed-in account when it may approve and reject leave. */
async function decider(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "decide_dorm_leave")) forbidden();
  return account;
}

/** The picture of the form; a browser sends an empty file when none was picked. */
async function sentAttachment(form: FormData): Promise<SentFile | null> {
  const picked = form.get(ATTACHMENT_FIELD);
  if (!(picked instanceof File) || picked.size === 0) return null;
  return {
    name: picked.name,
    bytes: new Uint8Array(await picked.arrayBuffer()),
  };
}

async function sentLeave(form: FormData): Promise<SentLeaveRequest> {
  return {
    kind: text(form, "kind"),
    startsAt: text(form, "startsAt"),
    endsAt: text(form, "endsAt"),
    specialReason: text(form, "specialReason"),
    purpose: text(form, "purpose"),
    destination: text(form, "destination"),
    contact: text(form, "contact"),
    attachment: await sentAttachment(form),
  };
}

/** "Ajukan izin". Whose leave it is comes from the account, never a field. */
export async function askLeaveAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await resident();
  const id = text(form, "id");
  const saved = await askLeave(
    database(),
    fileStorage(),
    actor,
    id,
    await sentLeave(form),
  );
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(LEAVE_ADDRESS);
  const kind = KIND_WORDS[saved.value.kind];
  return {
    error: null,
    done: `${kind} diajukan. Menunggu verifikasi Pengelola Asrama.`,
  };
}

/** "Batalkan" on a request of the account's own student. */
export async function cancelLeaveAction(id: string): Promise<FormState> {
  const actor = await resident();
  const cancelled = await cancelLeave(
    database(),
    fileStorage(),
    actor,
    String(id),
  );
  // A refusal stays beside its button, which a reload would take away.
  if (!cancelled.ok) return { error: cancelled.error, done: null };
  revalidatePath(LEAVE_ADDRESS);
  return { error: null, done: "Pengajuan dibatalkan." };
}

function showDecision(): void {
  // Perizinan asrama, Tugas saya, and the number beside Tugas saya in
  // the menu of every page change with a decision.
  revalidatePath("/", "layout");
}

const DECIDED_WORDS: Record<string, string> = {
  approved: "Izin disetujui.",
  rejected: "Izin ditolak.",
};

/**
 * "Setujui" and "Tolak" on a card. Who decided is the signed-in account,
 * never a field. A refusal stays on its card, which a reload would take
 * away.
 */
export async function decideLeaveAction(
  id: string,
  decision: string,
  note: string,
): Promise<DecisionAnswer> {
  const actor = await decider();
  const decided = await decideLeave(
    database(),
    fileStorage(),
    actor,
    String(id),
    String(decision),
    String(note),
  );
  if (!decided.ok) return refusedDecision(decided);
  showDecision();
  return keptDecision(DECIDED_WORDS[decided.value] ?? null);
}

/** The signed-in account when it may review every request that waits. */
async function complianceReviewer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "review_dorm_leave")) forbidden();
  return account;
}

/** The signed-in account when it may review sick leave that waits. */
async function healthReviewer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "review_sick_dorm_leave")) forbidden();
  return account;
}

const REVIEWED_WORDS: Record<string, string> = {
  rejected: "Izin ditolak.",
  recommended: "Izin direkomendasikan.",
};

/**
 * "Rekomendasikan" and "Tolak" of BAM - KI or BAM - Kesehatan on a card. Who reviewed is
 * the signed-in account, never a field. A refusal stays on its card,
 * which a reload would take away.
 */
export async function reviewLeaveAction(
  id: string,
  review: string,
  note: string,
): Promise<ReviewAnswer> {
  const actor = await complianceReviewer();
  return reviewAs(actor, id, review, note);
}

/** "Rekomendasikan" and "Tolak" of BAM - Kesehatan, on sick leave only. */
export async function reviewSickLeaveAction(
  id: string,
  review: string,
  note: string,
): Promise<ReviewAnswer> {
  const actor = await healthReviewer();
  return reviewAs(actor, id, review, note);
}

async function reviewAs(
  actor: Account,
  id: string,
  review: string,
  note: string,
): Promise<ReviewAnswer> {
  const reviewed = await reviewLeave(
    database(),
    fileStorage(),
    actor,
    String(id),
    String(review),
    String(note),
  );
  if (!reviewed.ok) {
    return { ...refusedDecision(reviewed), recommendations: null };
  }
  showDecision();
  const kept = keptDecision(REVIEWED_WORDS[reviewed.value] ?? null);
  if (reviewed.value !== "recommended") {
    return { ...kept, recommendations: null };
  }
  const read = await readRecommendations(database(), [String(id)]);
  return { ...kept, recommendations: read.get(String(id)) ?? [] };
}

/** The signed-in account when it may give any approved leave a later return time. */
async function extender(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "extend_dorm_leave")) forbidden();
  return account;
}

/** The signed-in account when it may give approved sick leave a later return time. */
async function sickLeaveExtender(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "extend_sick_dorm_leave")) forbidden();
  return account;
}

/** The card of a leave as the account sees it now, or null when it no longer does. */
async function cardNow(account: Account, leaveId: string) {
  const visible = leaveBoardReach(account);
  if (visible === null) return null;
  const attachments = leaveAttachmentReach(account);
  return readLeaveCard(database(), visible, leaveId, new Date(), attachments);
}

async function extendAs(
  actor: Account,
  leaveId: string,
  newEnd: string,
  reason: string,
): Promise<ExtendAnswer> {
  const extended = await extendLeave(
    database(),
    actor,
    leaveId,
    newEnd,
    reason,
  );
  if (!extended.ok) return { error: extended.error, done: null, card: null };
  showDecision();
  return {
    error: null,
    done: `Jam kembali diperpanjang sampai ${extended.value}.`,
    card: await cardNow(actor, leaveId),
  };
}

/**
 * "Perpanjang jam kembali" of BAM - KI and BAM - Kabid Sisfo on a card,
 * with "Jam kembali baru" and "Alasan". Who extended is the signed-in
 * account, never a field. A refusal stays on its card, which a reload
 * would take away.
 */
export async function extendLeaveAction(
  leaveId: string,
  newEnd: string,
  reason: string,
): Promise<ExtendAnswer> {
  const actor = await extender();
  return extendAs(actor, String(leaveId), String(newEnd), String(reason));
}

/** "Perpanjang jam kembali" of BAM - Kesehatan, on sick leave only. */
export async function extendSickLeaveAction(
  leaveId: string,
  newEnd: string,
  reason: string,
): Promise<ExtendAnswer> {
  const actor = await sickLeaveExtender();
  return extendAs(actor, String(leaveId), String(newEnd), String(reason));
}

/** The signed-in account when it may verify reports of a return. */
async function verifier(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "verify_dorm_return")) forbidden();
  return account;
}

/** The signed-in account when it may approve and reject reports of a return as BAM - KI. */
async function checker(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "check_dorm_return")) forbidden();
  return account;
}

/** The signed-in account when it may validate reports of a return. */
async function validator(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "validate_dorm_return")) forbidden();
  return account;
}

/** The signed-in account when it may record a return directly. */
async function recorder(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "record_dorm_return")) forbidden();
  return account;
}

/**
 * "Catat sudah kembali" on a card, with "Waktu kembali" and "Catatan". Who recorded is
 * the signed-in account, and now is the server's clock, never a field. A
 * refusal stays on its card, which a reload would take away.
 */
export async function recordReturnAction(
  leaveId: string,
  returnedAt: string,
  noteChoice: string,
  noteText: string,
): Promise<FormState> {
  const actor = await recorder();
  const recorded = await recordReturn(
    database(),
    fileStorage(),
    actor,
    String(leaveId),
    String(returnedAt),
    { choice: String(noteChoice), text: String(noteText) },
    new Date(),
  );
  if (!recorded.ok) return { error: recorded.error, done: null };
  revalidatePath(LEAVE_ADDRESS);
  return { error: null, done: recorded.value };
}

/** The signed-in account when it may report out of and back to the dorm on its own leave. */
async function reporter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "report_dorm_return")) forbidden();
  return account;
}

function answerOf(decided: Decided<DecidedStatus>): DecisionAnswer {
  if (!decided.ok) return refusedDecision(decided);
  showDecision();
  return keptDecision(REPORT_DECIDED_WORDS[decided.value]);
}

/**
 * "Verifikasi" and "Tolak" of BAM - BPHK on a report of a return. Who
 * decided is the signed-in account, never a field. A refusal stays on
 * its card, which a reload would take away.
 */
export async function verifyReturnAction(
  reportId: string,
  decision: string,
  note: string,
): Promise<DecisionAnswer> {
  const actor = await verifier();
  const decided = await verifyReturn(
    database(),
    actor,
    String(reportId),
    String(decision),
    String(note),
  );
  return answerOf(decided);
}

/**
 * "Setujui" and "Tolak" of BAM - KI on a report of a return; "Tolak"
 * also puts the resident on Pengumuman pelanggaran. Who decided is the
 * signed-in account, and now is the server's clock, never a field. A refusal stays on its card,
 * which a reload would take away.
 */
export async function checkReturnAction(
  reportId: string,
  decision: string,
  note: string,
): Promise<DecisionAnswer> {
  const actor = await checker();
  const decided = await checkReturn(
    database(),
    actor,
    String(reportId),
    String(decision),
    String(note),
    new Date(),
  );
  return answerOf(decided);
}

/** "Validasi kembali" and "Tolak" of Pengelola Asrama on a report of a return. */
export async function validateReturnAction(
  reportId: string,
  decision: string,
  note: string,
  noteChoice: string,
  noteText: string,
): Promise<DecisionAnswer> {
  const actor = await validator();
  const decided = await validateReturn(
    database(),
    fileStorage(),
    actor,
    String(reportId),
    String(decision),
    String(note),
    { choice: String(noteChoice), text: String(noteText) },
  );
  return answerOf(decided);
}

/**
 * "Kirim laporan kembali". Whose leave it is comes from the account, and
 * the time of the report from the server's clock, never a field.
 */
export async function sendReturnReportAction(
  form: FormData,
): Promise<Parsed<string>> {
  const actor = await reporter();
  const photo = await sentCameraPhoto(form, RETURN_PHOTO_FILE_NAME);
  if (!photo.ok) return photo;
  const sent = await sendReturnReport(
    database(),
    fileStorage(),
    actor,
    text(form, "leaveId"),
    text(form, "reportId"),
    photo.value,
    new Date(),
  );
  if (sent.ok) revalidatePath(LEAVE_ADDRESS);
  return sent;
}

/**
 * "Kirim laporan keluar". Whose leave it is comes from the account, and
 * the time of the report from the server's clock, never a field.
 */
export async function sendDepartureReportAction(
  form: FormData,
): Promise<Parsed<string>> {
  const actor = await reporter();
  const photo = await sentCameraPhoto(form, DEPARTURE_PHOTO_FILE_NAME);
  if (!photo.ok) return photo;
  const sent = await sendDepartureReport(
    database(),
    fileStorage(),
    actor,
    text(form, "leaveId"),
    text(form, "reportId"),
    photo.value,
    new Date(),
  );
  if (sent.ok) revalidatePath(LEAVE_ADDRESS);
  return sent;
}

/** The note under the times of the form, while they are typed. */
export async function describeLeaveAction(
  kind: string,
  startsAt: string,
  endsAt: string,
): Promise<LeaveNote | null> {
  const actor = await resident();
  return describeLeave(database(), actor, {
    kind: String(kind),
    startsAt: String(startsAt),
    endsAt: String(endsAt),
  });
}
