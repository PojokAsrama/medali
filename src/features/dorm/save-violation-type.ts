import { eq } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { momentOf } from "@/db/row-version";
import { dormViolationTypeChanges, dormViolationTypes } from "@/db/schema";
import { brokeUniqueRule } from "@/db/unique-violation";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import type {
  LoggedViolationType,
  TypeChangeAction,
} from "./violation-type-ids";
import {
  parseViolationType,
  type SentViolationType,
  type ViolationTypeInput,
} from "./violation-type-input";

/** The database's rules that two types never share a name or a Kode. */
const NAME_RULE = "dorm_violation_types_name_unique";
const CODE_RULE = "dorm_violation_types_code_unique";

export const NOT_ALLOWED_TO_MANAGE_TYPES = {
  ok: false,
  error:
    "Anda tidak berhak mengelola jenis pelanggaran. Daftar ini dikelola oleh BAM - KI dan BAM - Kabid Sisfo.",
} as const;

export const NAME_TAKEN = {
  ok: false,
  error: "Sudah ada jenis pelanggaran dengan nama ini. Pakai nama lain.",
} as const;

export const CODE_TAKEN = {
  ok: false,
  error: "Sudah ada jenis pelanggaran dengan kode ini. Pakai kode lain.",
} as const;

export const TYPE_NOT_FOUND = {
  ok: false,
  error: "Jenis pelanggaran ini tidak ditemukan. Muat ulang halaman.",
} as const;

export const TYPE_CHANGED_MEANWHILE = {
  ok: false,
  error:
    "Jenis pelanggaran ini baru saja diubah orang lain, jadi isian Anda tidak disimpan. Muat ulang halaman, lalu ubah lagi bila masih perlu.",
} as const;

type StoredType = typeof dormViolationTypes.$inferSelect;

function loggedOf(type: StoredType): LoggedViolationType {
  return {
    code: type.code,
    name: type.name,
    level: type.level,
    points: type.points,
    followUp: type.followUp,
    active: type.active,
  };
}

function isSame(type: StoredType, input: ViolationTypeInput): boolean {
  return (
    type.code === input.code &&
    type.name === input.name &&
    type.level === input.level &&
    type.points === input.points &&
    type.followUp === input.followUp
  );
}

async function logChange(
  tx: Database,
  actorId: string,
  action: TypeChangeAction,
  before: StoredType | null,
  after: StoredType,
): Promise<void> {
  await tx.insert(dormViolationTypeChanges).values({
    typeId: after.id,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
    action,
    before: before === null ? null : loggedOf(before),
    after: loggedOf(after),
  });
}

async function heldType(tx: Database, id: string): Promise<StoredType | null> {
  const [type] = await tx
    .select()
    .from(dormViolationTypes)
    .where(eq(dormViolationTypes.id, id))
    .for("update");
  return type ?? null;
}

/**
 * Runs a write, answering a name another type has with NAME_TAKEN and a
 * Kode another type has with CODE_TAKEN.
 */
async function keepingNamesApart<Answer>(
  write: () => Promise<Parsed<Answer>>,
): Promise<Parsed<Answer>> {
  try {
    return await write();
  } catch (error) {
    if (brokeUniqueRule(error, NAME_RULE)) return NAME_TAKEN;
    if (brokeUniqueRule(error, CODE_RULE)) return CODE_TAKEN;
    throw error;
  }
}

/**
 * "Tambah jenis": a new type, on, after the others of its level, with a
 * line in the log. Two types never share a name or a Kode, so a form sent twice
 * adds one.
 */
export async function addViolationType(
  db: Database,
  actor: AccountForAccess,
  sent: SentViolationType,
): Promise<Parsed<{ name: string }>> {
  if (!may(actor.roles, "manage_dorm_violation_types")) {
    return NOT_ALLOWED_TO_MANAGE_TYPES;
  }
  const parsed = parseViolationType(sent);
  if (!parsed.ok) return parsed;
  return keepingNamesApart(() =>
    db.transaction(async (tx) => {
      const [added] = await tx
        .insert(dormViolationTypes)
        .values(parsed.value)
        .returning();
      if (!added) throw new Error("The violation type was not added.");
      await logChange(tx, actor.id, "added", null, added);
      return { ok: true, value: { name: added.name } };
    }),
  );
}

async function change(
  tx: Database,
  actorId: string,
  id: string,
  version: Date,
  input: ViolationTypeInput,
): Promise<Parsed<{ name: string }>> {
  const before = await heldType(tx, id);
  if (before === null) return TYPE_NOT_FOUND;
  if (before.changedAt.getTime() !== version.getTime()) {
    return TYPE_CHANGED_MEANWHILE;
  }
  if (isSame(before, input)) return { ok: true, value: { name: input.name } };
  const [after] = await tx
    .update(dormViolationTypes)
    .set({ ...input, changedAt: new Date() })
    .where(eq(dormViolationTypes.id, id))
    .returning();
  if (!after) throw new Error("The violation type was not changed.");
  await logChange(tx, actorId, "changed", before, after);
  return { ok: true, value: { name: after.name } };
}

/**
 * "Simpan" of a changed type: its Kode, name, level, points and follow-up, with
 * a line in the log that keeps it before and after. Violations recorded
 * with it keep the points of their own moment. Refused when the type was
 * changed since the form opened, as `version` tells. Sent with nothing
 * changed, it is answered as saved and logs nothing.
 */
export async function changeViolationType(
  db: Database,
  actor: AccountForAccess,
  id: string,
  version: string,
  sent: SentViolationType,
): Promise<Parsed<{ name: string }>> {
  if (!may(actor.roles, "manage_dorm_violation_types")) {
    return NOT_ALLOWED_TO_MANAGE_TYPES;
  }
  const parsed = parseViolationType(sent);
  if (!parsed.ok) return parsed;
  if (!isUuid(id)) return TYPE_NOT_FOUND;
  const moment = momentOf(version);
  if (moment === null) return TYPE_CHANGED_MEANWHILE;
  return keepingNamesApart(() =>
    db.transaction((tx) => change(tx, actor.id, id, moment, parsed.value)),
  );
}

/**
 * "Nonaktifkan" or "Aktifkan": a type switched off is no longer offered
 * when a violation is recorded, and one switched on is offered again,
 * with a line in the log. Asked for the state the type is in already, it
 * is answered as done and logs nothing, so a second press changes
 * nothing.
 */
export async function switchViolationType(
  db: Database,
  actor: AccountForAccess,
  id: string,
  active: boolean,
): Promise<Parsed<{ name: string }>> {
  if (!may(actor.roles, "manage_dorm_violation_types")) {
    return NOT_ALLOWED_TO_MANAGE_TYPES;
  }
  if (!isUuid(id)) return TYPE_NOT_FOUND;
  return db.transaction(async (tx) => {
    const before = await heldType(tx, id);
    if (before === null) return TYPE_NOT_FOUND;
    if (before.active === active) {
      return { ok: true, value: { name: before.name } };
    }
    const [after] = await tx
      .update(dormViolationTypes)
      .set({ active, changedAt: new Date() })
      .where(eq(dormViolationTypes.id, id))
      .returning();
    if (!after) throw new Error("The violation type was not switched.");
    const action = active ? "switched_on" : "switched_off";
    await logChange(tx, actor.id, action, before, after);
    return { ok: true, value: { name: after.name } };
  });
}
