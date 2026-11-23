import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { keptFileName } from "@/clarifications/clarification-input";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormLeaves } from "@/db/schema";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Parsed } from "@/parsed";
import { FILE_NOT_KEPT, NO_FILE_STORAGE } from "./clarification-messages";
import {
  ATTACHMENT_MISSING,
  LEAVE_ATTACHMENT_FAULTS,
  LEAVE_ATTACHMENT_FOLDER,
  LEAVE_ATTACHMENT_RULE,
} from "./leave-attachment";
import { type LeaveInput, parseLeave, type SentLeave } from "./leave-input";
import {
  ASK_NOT_ALLOWED,
  LEAVE_ALREADY_SENT,
  LEAVE_OVERLAPS,
  NOT_A_RESIDENT,
} from "./leave-messages";
import { lockStudent, overlapsOwn } from "./leave-store";
import { readStudentDorm } from "./student-dorm";

type StoredLeave = typeof dormLeaves.$inferSelect;

/** A leave request as the form sends it, with its picture: nothing in it is trusted. */
export interface SentLeaveRequest extends SentLeave {
  /** Null when no picture came with it. */
  attachment: SentFile | null;
}

/** The picture of a request as its row names it, once it is kept. */
interface KeptAttachment {
  fileKey: string;
  fileName: string;
  fileContentType: string;
  fileSize: number;
}

function refusal(error: string) {
  return { ok: false, error } as const;
}

/** What is wrong with a sent picture, in words, or null. */
function attachmentFault(attachment: SentFile | null): string | null {
  if (attachment === null) return ATTACHMENT_MISSING;
  const fault = fileFault(attachment, LEAVE_ATTACHMENT_RULE);
  return fault === null ? null : LEAVE_ATTACHMENT_FAULTS[fault];
}

/**
 * Puts the picture in the file storage, checked once more on the way. A
 * storage that fails or cannot be reached is not an error to pass on:
 * the resident is told to try again, and the cause is logged, which
 * names no person and no key.
 */
async function keepAttachment(
  store: FileStore,
  attachment: SentFile,
): Promise<Parsed<KeptAttachment>> {
  try {
    const kept = await keepFile(
      store,
      LEAVE_ATTACHMENT_FOLDER,
      attachment,
      LEAVE_ATTACHMENT_RULE,
    );
    if (!kept.ok) return refusal(LEAVE_ATTACHMENT_FAULTS[kept.fault]);
    return {
      ok: true,
      value: {
        fileKey: kept.key,
        fileName: keptFileName(attachment.name),
        fileContentType: kept.contentType,
        fileSize: attachment.bytes.length,
      },
    };
  } catch (error) {
    console.error("The picture of a dorm leave request was not kept.", error);
    return FILE_NOT_KEPT;
  }
}

/**
 * Removes a kept picture that got no request. When the storage fails
 * here too the send is not made to fail for it: the picture stays,
 * unreachable by anyone, and the log says which one.
 */
async function dropAttachment(store: FileStore, fileKey: string) {
  try {
    await store.remove(fileKey);
  } catch (error) {
    console.error(`The kept picture ${fileKey} has no leave request.`, error);
  }
}

/**
 * Whether the request kept under a key is the one this form added
 * before: of the same student, with every part the same and a picture of
 * the same name. A form whose parts were changed after it was sent is
 * not the same form: taking it for one would drop the change while
 * saying it was saved.
 */
function isSameRequest(
  kept: StoredLeave,
  studentId: string,
  input: LeaveInput,
  attachment: KeptAttachment,
): boolean {
  return (
    kept.studentId === studentId &&
    kept.kind === input.kind &&
    kept.startsAt.getTime() === input.start.getTime() &&
    kept.endsAt.getTime() === input.end.getTime() &&
    kept.specialReason === input.specialReason &&
    kept.purpose === input.purpose &&
    kept.destination === input.destination &&
    kept.contact === input.contact &&
    kept.fileName === attachment.fileName
  );
}

/** The answer to a send, and whether it added the request. */
interface Saved {
  answer: Parsed<LeaveInput>;
  isAdded: boolean;
}

async function save(
  tx: Database,
  studentId: string,
  id: string,
  input: LeaveInput,
  attachment: KeptAttachment,
  moment: Date,
): Promise<Saved> {
  await lockStudent(tx, studentId);
  const saved = { ok: true, value: input } as const;
  const [kept] = await tx
    .select()
    .from(dormLeaves)
    .where(eq(dormLeaves.id, id));
  if (kept) {
    const isSame = isSameRequest(kept, studentId, input, attachment);
    return { answer: isSame ? saved : LEAVE_ALREADY_SENT, isAdded: false };
  }
  if (await overlapsOwn(tx, studentId, input)) {
    return { answer: LEAVE_OVERLAPS, isAdded: false };
  }
  await tx.insert(dormLeaves).values({
    id,
    studentId,
    kind: input.kind,
    startsAt: input.start,
    endsAt: input.end,
    specialReason: input.specialReason,
    purpose: input.purpose,
    destination: input.destination,
    contact: input.contact,
    sentAt: moment,
    ...attachment,
  });
  return { answer: saved, isAdded: true };
}

/**
 * "Ajukan izin": keeps a leave request of the actor's own student, as
 * Diajukan, with its picture of "Lampiran data dukung", a JPG or PNG of
 * 4 MB at most, for every kind. Refused for a role that may not ask, for
 * a student who lives in no dorm today, for times or words the rules
 * refuse, for a picture missing or refused, and for times that overlap
 * another request of theirs that waits or is approved. `id` is the key
 * its form made. A form sent twice is kept once: the second waits for
 * the first, then adds nothing, and its answer is the same as the first.
 * Two requests of one student at once are taken one after the other, so
 * two that overlap are never both kept. The picture goes to the file
 * storage first and the request is saved after; when that adds nothing
 * the picture is removed again. `store` is null where file keeping is
 * off: nothing is saved there, and the resident is told so.
 */
export async function askLeave(
  db: Database,
  store: FileStore | null,
  actor: Pick<Account, "roles" | "studentId">,
  id: string,
  sent: SentLeaveRequest,
  moment: Date = new Date(),
): Promise<Parsed<LeaveInput>> {
  if (!may(actor.roles, "ask_dorm_leave")) return ASK_NOT_ALLOWED;
  const { studentId } = actor;
  if (studentId === null) return NOT_A_RESIDENT;
  const parsed = parseLeave(sent, moment);
  if (!parsed.ok) return parsed;
  const wrongAttachment = attachmentFault(sent.attachment);
  if (wrongAttachment !== null || sent.attachment === null) {
    return refusal(wrongAttachment ?? ATTACHMENT_MISSING);
  }
  if (!isUuid(id)) return LEAVE_ALREADY_SENT;
  const dorm = await readStudentDorm(db, studentId, campusDay(moment));
  if (dorm === null) return NOT_A_RESIDENT;
  if (store === null) return NO_FILE_STORAGE;

  const kept = await keepAttachment(store, sent.attachment);
  if (!kept.ok) return kept;
  let isAdded = false;
  try {
    const saved = await db.transaction((tx) =>
      save(tx, studentId, id, parsed.value, kept.value, moment),
    );
    isAdded = saved.isAdded;
    return saved.answer;
  } finally {
    if (!isAdded) await dropAttachment(store, kept.value.fileKey);
  }
}
