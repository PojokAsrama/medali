import { eq } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormCompanions, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { DORM_NAMES, DORM_RESIDENTS } from "@/dorms/dorms";
import type { DormDay } from "@/dorms/resident-condition";
import type { Parsed } from "@/parsed";
import {
  COMPANION_DORM_IDS,
  type CompanionDormId,
  companionDormOf,
} from "./companion-dorms";
import {
  COMPANION_DORMS_NAMED,
  COMPANIONS_NOT_ALLOWED,
  NO_PERIOD_TO_NAME,
} from "./companion-messages";
import { parseCompanionNote } from "./companion-note";
import { livesWithCompanions } from "./lives-with-companions";

/** A kakak pendamping as the form sends it. */
export interface SentCompanion {
  studentId: string;
  dorm: string;
  note: string;
}

interface NewCompanion {
  studentId: string;
  dorm: CompanionDormId;
  note: string | null;
}

const STUDENT_MISSING = { ok: false, error: "Pilih mahasiswa." } as const;
const DORM_MISSING = { ok: false, error: "Pilih asrama." } as const;
const NOT_ACTIVE = {
  ok: false,
  error: "Mahasiswa tidak ditemukan atau tidak aktif. Muat ulang halaman.",
} as const;
const LIVES_WITH_COMPANIONS = {
  ok: false,
  error: `Mahasiswa ini penghuni ${COMPANION_DORMS_NAMED}, jadi tidak bisa ditetapkan sebagai kakak pendamping.`,
} as const;
const ALREADY_NAMED = {
  ok: false,
  error: "Mahasiswa ini sudah menjadi kakak pendamping.",
} as const;

function wrongDorm(dorm: CompanionDormId) {
  return {
    ok: false,
    error: `${DORM_NAMES[dorm]} hanya untuk ${DORM_RESIDENTS[dorm]}.`,
  } as const;
}

/** Checks a kakak pendamping as sent. An empty Keterangan is kept as none. */
export function parseCompanion(sent: SentCompanion): Parsed<NewCompanion> {
  if (!isUuid(sent.studentId)) return STUDENT_MISSING;
  const dorm = COMPANION_DORM_IDS.find((id) => id === sent.dorm);
  if (!dorm) return DORM_MISSING;
  const note = parseCompanionNote(sent.note);
  if (!note.ok) return note;
  return {
    ok: true,
    value: { studentId: sent.studentId, dorm, note: note.value },
  };
}

/**
 * Reads the student and holds the row until the transaction ends, as a
 * change to the student data does before it settles the duty. So naming
 * and such a change never run at the same moment: the second waits and
 * then sees what the first one saved.
 */
function lockStudent(tx: Database, dormDay: DormDay, studentId: string) {
  return tx
    .select({
      name: students.name,
      sex: students.sex,
      status: students.status,
      deletedAt: students.deletedAt,
      livesWithCompanions: livesWithCompanions(dormDay),
    })
    .from(students)
    .where(eq(students.id, studentId))
    .for("update");
}

async function save(
  tx: Database,
  dormDay: DormDay,
  companion: NewCompanion,
): Promise<Parsed<string>> {
  const [student] = await lockStudent(tx, dormDay, companion.studentId);
  if (!student || student.deletedAt !== null) return NOT_ACTIVE;
  if (student.status !== "active") return NOT_ACTIVE;
  if (student.livesWithCompanions) return LIVES_WITH_COMPANIONS;
  if (companion.dorm !== companionDormOf(student.sex)) {
    return wrongDorm(companion.dorm);
  }

  const named = await tx
    .insert(dormCompanions)
    .values(companion)
    .onConflictDoNothing()
    .returning({ studentId: dormCompanions.studentId });
  if (named.length === 0) return ALREADY_NAMED;
  return {
    ok: true,
    value: `${student.name} ditetapkan sebagai kakak pendamping ${DORM_NAMES[companion.dorm]}.`,
  };
}

/**
 * Names a student kakak pendamping of Dana Rakca or Cipta Bakti, and gives
 * back what to tell the staff. Only an active student who is no resident
 * of those two on the day, today when none is given, and only for the dorm
 * that fits their jenis kelamin. A resident of Wismantara can be named. A student is named once: the database keeps
 * that, so two people naming the same student at once cannot both succeed.
 * The student row is held while it is checked, so a change that makes the
 * student unfit at the same moment cannot slip in between.
 */
export async function nameCompanion(
  db: Database,
  actor: Pick<Account, "roles">,
  sent: SentCompanion,
  day?: string,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_companions")) {
    return COMPANIONS_NOT_ALLOWED;
  }
  const companion = parseCompanion(sent);
  if (!companion.ok) return companion;
  const dormDay = await readDormDay(db, day);
  if (dormDay === null) return NO_PERIOD_TO_NAME;
  return db.transaction((tx) => save(tx, dormDay, companion.value));
}
