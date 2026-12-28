import { and, eq, sql } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormDamagePhotos,
  dormDamageReports,
  dormRooms,
  students,
} from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { shownMoment } from "@/ui/day";
import {
  type DamageFields,
  type NewDamage,
  nameKey,
  parseDamage,
} from "./damage-input";
import { readAssetStaff } from "./damage-staff";
import {
  alreadyOpenWords,
  DAMAGE_NOT_A_RESIDENT,
  DAMAGE_NOT_ALLOWED,
  DAMAGE_NOT_FOUND,
  DAMAGE_PHOTO_FOLDER,
  DAMAGE_SENT,
  NO_DAMAGE_PHOTO_STORAGE,
} from "./damage-words";
import { dropReportPhoto, keepReportPhoto } from "./report-photo-store";
import { RETURN_PHOTO_FAULTS, RETURN_PHOTO_RULE } from "./return-photo";
import { readStudentDorm } from "./student-dorm";

type DamageRow = typeof dormDamageReports.$inferInsert;

const SENT = { ok: true, value: DAMAGE_SENT } as const;

async function hasRoom(
  db: Database,
  dorm: DormId,
  damage: NewDamage,
): Promise<boolean> {
  if (damage.placeKind !== "room" && damage.placeKind !== "in_front") {
    return true;
  }
  const [room] = await db
    .select({ id: dormRooms.id })
    .from(dormRooms)
    .where(
      and(
        eq(dormRooms.dorm, dorm),
        eq(dormRooms.floor, damage.floor ?? 0),
        eq(dormRooms.number, damage.placeName),
      ),
    );
  return room !== undefined;
}

/** Whether the picked receiver of an outside report is asset staff of the dorm. */
async function hasReceiver(
  db: Database,
  dorm: DormId,
  { receiverId }: NewDamage,
  day: string,
): Promise<boolean> {
  if (receiverId === null) return true;
  const staff = await readAssetStaff(db, dorm, day);
  return staff.some((one) => one.studentId === receiverId);
}

/** What a second report of the same open damage answers, or null without one. */
async function answerOfOpen(
  db: Database,
  row: DamageRow,
): Promise<Parsed<string> | null> {
  const [open] = await db
    .select({
      asset: dormDamageReports.asset,
      floor: dormDamageReports.floor,
      placeKind: dormDamageReports.placeKind,
      placeName: dormDamageReports.placeName,
      reportedAt: dormDamageReports.reportedAt,
      reporter: students.name,
    })
    .from(dormDamageReports)
    .innerJoin(students, eq(students.id, dormDamageReports.reportedBy))
    .where(
      and(
        eq(dormDamageReports.status, "open"),
        eq(dormDamageReports.dorm, row.dorm),
        sql`coalesce(${dormDamageReports.floor}, 0) = ${row.floor ?? 0}`,
        eq(dormDamageReports.placeKind, row.placeKind),
        eq(dormDamageReports.placeKey, row.placeKey),
        eq(dormDamageReports.assetKey, row.assetKey),
      ),
    );
  if (!open) return null;
  const when = shownMoment(open.reportedAt);
  const error = alreadyOpenWords(open.asset, open, open.reporter, when);
  return { ok: false, error };
}

/** What a key kept already answers: the same as the first time, to its sender. */
async function answerOfKept(
  db: Database,
  reportId: string,
  studentId: string,
): Promise<Parsed<string> | null> {
  const [kept] = await db
    .select({ reportedBy: dormDamageReports.reportedBy })
    .from(dormDamageReports)
    .where(eq(dormDamageReports.id, reportId));
  if (!kept) return null;
  return kept.reportedBy === studentId ? SENT : DAMAGE_NOT_FOUND;
}

/**
 * Adds a report with its photo of the damage. The database keeps one per
 * key and one open per asset and place, so a second at once adds nothing.
 */
function addReport(
  db: Database,
  row: DamageRow,
  photoKey: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const added = await tx
      .insert(dormDamageReports)
      .values(row)
      .onConflictDoNothing()
      .returning({ id: dormDamageReports.id });
    if (added.length === 0) return false;
    await tx.insert(dormDamagePhotos).values({
      reportId: row.id,
      side: "damage",
      sentBy: row.reportedBy,
      photoKey,
      sentAt: row.reportedAt,
    });
    return true;
  });
}

/**
 * A resident's report of a damaged asset of their own dorm. The dorm and
 * the reporter come from the account and the time from the server's
 * clock. The photo goes to the file storage first and the report is
 * saved after; when that adds nothing the photo is removed again.
 */
export async function sendDamageReport(
  db: Database,
  store: FileStore | null,
  actor: Pick<Account, "roles" | "studentId">,
  reportId: string,
  fields: DamageFields,
  photo: SentFile,
  at: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "report_dorm_damage")) return DAMAGE_NOT_ALLOWED;
  const { studentId } = actor;
  if (studentId === null) return DAMAGE_NOT_ALLOWED;
  if (!isUuid(reportId)) return DAMAGE_NOT_FOUND;
  const fault = fileFault(photo, RETURN_PHOTO_RULE);
  if (fault !== null) return { ok: false, error: RETURN_PHOTO_FAULTS[fault] };
  const parsed = parseDamage(fields);
  if (!parsed.ok) return parsed;
  const damage = parsed.value;
  const dorm = await readStudentDorm(db, studentId, campusDay(at));
  if (dorm === null) return DAMAGE_NOT_A_RESIDENT;
  const before = await answerOfKept(db, reportId, studentId);
  if (before !== null) return before;
  if (!(await hasRoom(db, dorm, damage))) {
    return { ok: false, error: "Kamar itu tidak ada di lantai tersebut." };
  }
  if (!(await hasReceiver(db, dorm, damage, campusDay(at)))) {
    return {
      ok: false,
      error: "Penerima bukan BAM - Aset & Logistik asrama ini.",
    };
  }
  const row: DamageRow = {
    ...damage,
    id: reportId,
    dorm,
    placeKey: nameKey(damage.placeName),
    assetKey: nameKey(damage.asset),
    reportedBy: studentId,
    reportedAt: at,
  };
  const open = await answerOfOpen(db, row);
  if (open !== null) return open;
  if (store === null) return NO_DAMAGE_PHOTO_STORAGE;

  const kept = await keepReportPhoto(store, DAMAGE_PHOTO_FOLDER, photo);
  if (!kept.ok) return kept;
  let added = false;
  try {
    added = await addReport(db, row, kept.value);
  } finally {
    if (!added) await dropReportPhoto(store, kept.value);
  }
  if (added) return SENT;
  const again = await answerOfKept(db, reportId, studentId);
  return again ?? (await answerOfOpen(db, row)) ?? DAMAGE_NOT_FOUND;
}
