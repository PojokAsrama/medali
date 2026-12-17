import { and, eq, or, type SQL } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormLeaves, students } from "@/db/schema";
import type { Download, Refusal } from "@/files/download-response";
import type { FileStore } from "@/files/file-store";

export type OpenedLeaveAttachment =
  | { ok: true; file: Download }
  | { ok: false; refusal: Refusal };

function refused(refusal: Refusal): OpenedLeaveAttachment {
  return { ok: false, refusal };
}

/** The requests of the account's own student, for a resident. */
function ownOf(account: AccountForAccess): SQL | undefined {
  if (!may(account.roles, "ask_dorm_leave")) return undefined;
  if (account.studentId === null) return undefined;
  return eq(students.id, account.studentId);
}

/** Which requests' pictures an account may open: those staff reach, and its own. */
function whichOf(account: AccountForAccess, visible: SQL | null): SQL | null {
  return or(visible ?? undefined, ownOf(account)) ?? null;
}

interface KeptAttachment {
  key: string;
  name: string;
  contentType: string;
}

/** The picture of a request, when its student is among `which`, or null; "removed" once it was removed. */
async function attachmentWithin(
  db: Database,
  which: SQL,
  leaveId: string,
): Promise<KeptAttachment | "removed" | null> {
  const [leave] = await db
    .select({
      key: dormLeaves.fileKey,
      name: dormLeaves.fileName,
      contentType: dormLeaves.fileContentType,
      removedAt: dormLeaves.fileRemovedAt,
    })
    .from(dormLeaves)
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(and(eq(dormLeaves.id, leaveId), which));
  if (!leave) return null;
  if (leave.removedAt !== null) return "removed";
  if (leave.key === null) return null;
  if (leave.name === null || leave.contentType === null) return null;
  return { key: leave.key, name: leave.name, contentType: leave.contentType };
}

/**
 * A storage that fails or cannot be reached is not an error to pass on:
 * the person is told to try again, and the cause is logged, which names
 * no person and no key.
 */
async function keptBytes(
  store: FileStore,
  key: string,
): Promise<Uint8Array | "unreachable" | null> {
  try {
    return await store.get(key);
  } catch (error) {
    console.error("The kept picture of a leave request was not opened.", error);
    return "unreachable";
  }
}

/**
 * The picture of "Lampiran data dukung" of a leave request, for the
 * accounts that may open it: the resident who sent it, and staff who may
 * see that leave, among the requests `visible` holds, which the caller
 * reads from the rights to see and review dorm leave: for Ketua Program
 * Studi those of their own program only, for BAM - KI those that wait.
 * `visible` is null for an account without such a right. The picture of a request out of reach answers as
 * one that does not exist, so nobody learns which requests there are.
 * `account` is null for a visitor who is not signed in, and `id` comes
 * from the address and is not trusted.
 */
export async function openLeaveAttachment(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess | null,
  visible: SQL | null,
  id: string,
): Promise<OpenedLeaveAttachment> {
  if (account === null) return refused("not-signed-in");
  const which = whichOf(account, visible);
  if (which === null) return refused("not-allowed");
  // Where file keeping is off, no picture was kept.
  if (store === null || !isUuid(id)) return refused("not-found");

  const kept = await attachmentWithin(db, which, id);
  if (kept === null) return refused("not-found");
  if (kept === "removed") return refused("removed");
  const bytes = await keptBytes(store, kept.key);
  if (bytes === "unreachable") return refused("unreachable");
  if (bytes === null) return refused("not-found");
  return {
    ok: true,
    file: { name: kept.name, contentType: kept.contentType, bytes },
  };
}
