import { and, eq } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormLeaves } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { shownMoment } from "@/ui/day";
import { LEAVE_NOT_FOUND } from "./leave-messages";
import { momentOf } from "./leave-time";
import { isOwnRecord, OWN_RECORD } from "./own-record";
import { removeLeavePhotos } from "./remove-leave-pictures";
import {
  RECORD_NOT_ALLOWED,
  RETURN_TIME_NEEDED,
  returnRecordedWords,
} from "./return-messages";
import { type ReturnNote, returnNoteOf } from "./return-note";
import { lateMinutes, recordFault } from "./return-rules";
import { hasOpenReport, lockLeave } from "./return-store";

type Recorder = Pick<Account, "id" | "roles" | "studentId">;

/** The note as the form sent it, before it is checked. */
export interface SentReturnNote {
  choice: string;
  text: string;
}

async function record(
  tx: Database,
  actor: Recorder,
  leaveId: string,
  returnedAt: Date,
  note: ReturnNote,
  now: Date,
): Promise<Parsed<string>> {
  const leave = await lockLeave(tx, leaveId);
  if (!leave) return LEAVE_NOT_FOUND;
  if (isOwnRecord(actor.studentId, leave.studentId)) return OWN_RECORD;
  const waits = await hasOpenReport(tx, leaveId);
  const fault = recordFault(leave, waits, returnedAt, now);
  if (fault !== null) return fault;
  await tx
    .update(dormLeaves)
    .set({
      status: "completed",
      returnedAt,
      returnRecordedBy: actor.id,
      returnNote: note.choice,
      returnNoteText: note.text,
    })
    .where(and(eq(dormLeaves.id, leaveId), eq(dormLeaves.status, "approved")));
  const late = lateMinutes(returnedAt, leave.endsAt);
  return {
    ok: true,
    value: returnRecordedWords(shownMoment(returnedAt), late),
  };
}

/**
 * "Catat sudah kembali": makes leave that is out Selesai, back at
 * "Waktu kembali", a time on campus such as 2026-10-14T16:20, with who
 * recorded it and the note they chose, whose words are kept only for
 * Lainnya. The note is never chosen from the time: Kembali tepat waktu
 * stays as chosen when the return is late. A time after `now`, the moment on the server's clock, or
 * before the departure is refused, and so is leave with a report that
 * waits, which is checked instead. Refused for a role that may not
 * record, and for the account's own leave. It holds the leave first, so
 * of two returns recorded at once, or a return and a validation, the
 * second waits for the first, then is refused. An on-time return loses its
 * photos at once.
 */
export async function recordReturn(
  db: Database,
  store: FileStore | null,
  actor: Recorder,
  leaveId: string,
  sentTime: string,
  sentNote: SentReturnNote,
  now: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "record_dorm_return")) return RECORD_NOT_ALLOWED;
  if (!isUuid(leaveId)) return LEAVE_NOT_FOUND;
  const returnedAt = momentOf(sentTime);
  if (returnedAt === null) return RETURN_TIME_NEEDED;
  const note = returnNoteOf(sentNote.choice, sentNote.text);
  if (!note.ok) return note;
  const kept = note.value;
  const recorded = await db.transaction((tx) =>
    record(tx, actor, leaveId, returnedAt, kept, now),
  );
  if (recorded.ok) {
    await removeLeavePhotos(db, store, eq(dormLeaves.id, leaveId));
  }
  return recorded;
}
