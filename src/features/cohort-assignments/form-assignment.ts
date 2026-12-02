import type { Account } from "@/auth/accounts";
import type { Parsed } from "@/parsed";
import { formGroups } from "./form-groups";
import type { Forming } from "./forming-input";
import { replaceDraft } from "./replace-draft";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const NOBODY_WAITS = {
  ok: false,
  error:
    "Angkatan ini tidak punya mahasiswa aktif yang belum masuk kelompok pengasuhan.",
} as const;

type Actor = Pick<Account, "id" | "roles">;

/**
 * "Bentuk kelompok" and "Bentuk ulang": forms the groups of an angkatan
 * from its students who wait for one by the size and method asked, and
 * saves them as its draft; see `replaceDraft`.
 */
export function formAssignment(
  db: Parameters<typeof replaceDraft>[0],
  actor: Actor,
  forming: Forming,
): Promise<Parsed<number>> {
  return replaceDraft(db, actor, forming, async (tx) => {
    const waiting = await readWaitingStudents(
      tx,
      EVERY_ROW,
      forming.cohortYear,
    );
    if (waiting.length === 0) return NOBODY_WAITS;
    const formed = formGroups(waiting, forming.targetSize, forming.method);
    return {
      ok: true,
      value: formed.map((group) => ({ ...group, name: null })),
    };
  });
}
