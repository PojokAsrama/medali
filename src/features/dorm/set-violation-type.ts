import { and, eq } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormViolationChanges,
  dormViolations,
  dormViolationTypes,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import { NOT_ALLOWED_TO_MANAGE_TYPES } from "./save-violation-type";
import { BAM_CLARIFICATION } from "./violation-ids";
import { VIOLATION_NOT_FOUND } from "./violation-messages";

export const ALREADY_TYPED = {
  ok: false,
  error:
    "Jenis pelanggaran ini sudah dipilih oleh pengelola yang lain. Muat ulang halaman.",
} as const;

export const TYPE_NOT_OFFERED = {
  ok: false,
  error:
    "Jenis ini sudah dinonaktifkan atau tidak ada di daftar jenis pelanggaran. Muat ulang halaman, lalu pilih lagi.",
} as const;

export const OWN_VIOLATION_TYPED_BY_OTHERS = {
  ok: false,
  error:
    "Jenis pelanggaran Anda sendiri dipilih oleh pengelola jenis pelanggaran yang lain.",
} as const;

/** What the violation takes once typed: the name of its type and its points. */
export interface TypedViolation {
  typeName: string;
  points: number;
}

/**
 * The type picked, if it is on, its row locked until the violation is
 * typed, so it cannot be switched off or changed in between.
 */
async function typeOffered(tx: Database, typeId: string) {
  const [type] = await tx
    .select()
    .from(dormViolationTypes)
    .where(
      and(
        eq(dormViolationTypes.id, typeId),
        eq(dormViolationTypes.active, true),
      ),
    )
    .for("share");
  return type ?? null;
}

async function setType(
  tx: Database,
  actor: AccountForAccess,
  violationId: string,
  typeId: string,
): Promise<Parsed<TypedViolation>> {
  const [violation] = await tx
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.id, violationId))
    .for("update");
  if (
    !violation ||
    violation.cancelledAt !== null ||
    violation.removedAt !== null ||
    violation.punishment === BAM_CLARIFICATION
  )
    return VIOLATION_NOT_FOUND;
  if (violation.studentId === actor.studentId) {
    return OWN_VIOLATION_TYPED_BY_OTHERS;
  }
  if (violation.typeId !== null) return ALREADY_TYPED;
  const type = await typeOffered(tx, typeId);
  if (type === null) return TYPE_NOT_OFFERED;
  await tx
    .update(dormViolations)
    .set({ typeId: type.id, points: type.points })
    .where(eq(dormViolations.id, violationId));
  await tx.insert(dormViolationChanges).values({
    violationId,
    changedBy: actor.id,
    changedAt: WRITTEN_NOW,
    action: "typed",
    typeId: type.id,
    points: type.points,
  });
  return { ok: true, value: { typeName: type.name, points: type.points } };
}

/**
 * "Simpan jenis" on a violation recorded before "Jenis pelanggaran"
 * existed, which is "Belum berjenis" with 0 points: it takes the type
 * picked, which must be on, and that type's points of this moment, with
 * a line in the log. Its Alasan pelanggaran stays as it was typed. A
 * type is picked once: a violation typed already, by a second press or by
 * another account, is refused, as is a cancelled one and the actor's own.
 */
export async function setViolationType(
  db: Database,
  actor: AccountForAccess,
  violationId: string,
  typeId: string,
): Promise<Parsed<TypedViolation>> {
  if (!may(actor.roles, "manage_dorm_violation_types")) {
    return NOT_ALLOWED_TO_MANAGE_TYPES;
  }
  if (!isUuid(violationId)) return VIOLATION_NOT_FOUND;
  if (!isUuid(typeId)) return TYPE_NOT_OFFERED;
  return db.transaction((tx) => setType(tx, actor, violationId, typeId));
}
