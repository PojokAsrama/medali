"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { fileStorage } from "@/files/file-storage";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import type { ClarificationAnswer } from "./clarification-decision";
import { CLARIFICATIONS_ADDRESS } from "./clarification-list-address";
import { decideClarification } from "./decide-clarification";
import { STUDENT_ACTIVITIES_ADDRESS } from "./history-address";
import { attachmentsRemovedWords } from "./removable-proofs";
import {
  removeAcceptedAttachment,
  removeAllAcceptedAttachments,
} from "./remove-accepted-attachments";
import { sendClarification } from "./send-clarification";

/** A student asks under the right they have for their own attendance. */
async function clarificationSender(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "send_attendance_photo")) forbidden();
  return account;
}

async function clarificationDecider(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "decide_activity_clarifications"))
    forbidden();
  return account;
}

async function attachmentRemover(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "remove_accepted_clarification_files"))
    forbidden();
  return account;
}

/**
 * "Terima sebagai hadir", "Terima sebagai dispensasi" or "Tolak" on a
 * clarification card, with its Catatan. The numbers and the cards are
 * read again whatever the answer: a refusal often means the card is out
 * of date, as when someone else decided it first.
 */
export async function decideClarificationAction(
  clarificationId: string,
  kind: string,
  note: string,
): Promise<ClarificationAnswer> {
  const decider = await clarificationDecider();
  const answer = await decideClarification(
    database(),
    decider,
    { clarificationId, kind, note },
    new Date(),
    fileStorage() !== null,
  );
  revalidatePath(CLARIFICATIONS_ADDRESS);
  return answer;
}

/**
 * Keeps the clarification a student sends for one of their schedules.
 * The page is read again whatever the answer: a refusal often means the
 * row is out of date, as when the clarification time has ended since.
 */
export async function sendClarificationAction(
  form: FormData,
): Promise<Parsed<string>> {
  const sender = await clarificationSender();
  const file = form.get("file");
  const isSent = file instanceof File && file.size > 0;
  const sent = await sendClarification(
    database(),
    fileStorage(),
    sender,
    {
      scheduleId: text(form, "scheduleId"),
      reason: text(form, "reason"),
      explanation: text(form, "explanation"),
      file: isSent
        ? { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }
        : null,
    },
    new Date(),
  );
  revalidatePath(STUDENT_ACTIVITIES_ADDRESS);
  return sent;
}

/** "Hapus lampiran" on an accepted card. The cards are read again whatever the answer. */
export async function removeAcceptedAttachmentAction(
  clarificationId: string,
): Promise<ClarificationAnswer> {
  const remover = await attachmentRemover();
  const answer = await removeAcceptedAttachment(
    database(),
    fileStorage(),
    remover,
    clarificationId,
    new Date(),
  );
  revalidatePath(CLARIFICATIONS_ADDRESS);
  return answer;
}

/** "Hapus semua lampiran diterima (n)". The numbers and the cards are read again whatever the answer. */
export async function removeAllAcceptedAttachmentsAction(
  _before: FormState,
): Promise<FormState> {
  const remover = await attachmentRemover();
  const removed = await removeAllAcceptedAttachments(
    database(),
    fileStorage(),
    remover,
    new Date(),
  );
  revalidatePath(CLARIFICATIONS_ADDRESS);
  if (!removed.ok) return { error: removed.error, done: null };
  return { error: null, done: attachmentsRemovedWords(removed.value) };
}
