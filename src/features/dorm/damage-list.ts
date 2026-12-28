import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormDamagePhotos, dormDamageReports, students } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { shownMoment } from "@/ui/day";
import { damageReach } from "./damage-reach";
import {
  type AssetStaff,
  floorsOf,
  responsibleStaff,
} from "./damage-responsible";
import { readAssetStaff } from "./damage-staff";
import type { DamageLevel, DamageStatus, Place } from "./damage-words";
import { readStudentDorm } from "./student-dorm";

export const DAMAGE_PAGE_SIZE = 20;

export interface DamagePhoto {
  id: string;
  /** False once the file was removed as old proof, or none is kept. */
  isKept: boolean;
  name: string;
  sentAt: string;
}

export type DamageCard = Place & {
  id: string;
  dorm: DormId;
  asset: string;
  level: DamageLevel;
  note: string;
  status: DamageStatus;
  damage: DamagePhoto | null;
  repair: DamagePhoto | null;
  /** Who of the asset staff it is for, while it is open. */
  responsible: string[];
  /** Whether the reader is one of them. */
  isMine: boolean;
  canRepair: boolean;
  canCancel: boolean;
};

export interface DamageList {
  cards: DamageCard[];
  page: number;
  hasMore: boolean;
}

const EMPTY: DamageList = { cards: [], page: 1, hasMore: false };

/** What the account may do with open reports: close them in one dorm, cancel some. */
async function rightsOf(db: Database, account: AccountForAccess, day: string) {
  const { studentId, roles } = account;
  const repairs = studentId !== null && may(roles, "repair_dorm_damage");
  const repairDorm = repairs ? await readStudentDorm(db, studentId, day) : null;
  const cancelsAny = may(roles, "cancel_any_dorm_damage");
  const cancelsOwn = may(roles, "report_dorm_damage");
  return (report: { dorm: DormId; reportedBy: string }) => ({
    canRepair: report.dorm === repairDorm,
    canCancel: cancelsAny || (cancelsOwn && report.reportedBy === studentId),
  });
}

/**
 * What sorts first for one of the asset staff: the open damage of their
 * own dorm they are responsible for. Null for any other account.
 */
async function ownTurn(db: Database, account: AccountForAccess, day: string) {
  const { studentId, roles } = account;
  if (studentId === null || !may(roles, "repair_dorm_damage")) return null;
  const dorm = await readStudentDorm(db, studentId, day);
  if (dorm === null) return null;
  const staff = await readAssetStaff(db, dorm, day);
  const floors = floorsOf(studentId, staff);
  const onFloor =
    floors.length > 0 ? inArray(dormDamageReports.floor, floors) : sql`false`;
  // A report with no receiver or no floor makes the test unknown, and
  // Postgres would sort unknown before true.
  return sql`coalesce(${dormDamageReports.status} = 'open' and ${dormDamageReports.dorm} = ${dorm} and (${eq(dormDamageReports.receiverId, studentId)} or ${onFloor}), false)`;
}

async function photosOf(db: Database, reportIds: string[]) {
  if (reportIds.length === 0) return [];
  return db
    .select({
      id: dormDamagePhotos.id,
      reportId: dormDamagePhotos.reportId,
      side: dormDamagePhotos.side,
      photoKey: dormDamagePhotos.photoKey,
      removedAt: dormDamagePhotos.fileRemovedAt,
      sentAt: dormDamagePhotos.sentAt,
      name: students.name,
    })
    .from(dormDamagePhotos)
    .innerJoin(students, eq(students.id, dormDamagePhotos.sentBy))
    .where(inArray(dormDamagePhotos.reportId, reportIds));
}

async function staffOf(db: Database, dorms: DormId[], day: string) {
  const staff = new Map<DormId, AssetStaff[]>();
  for (const dorm of new Set(dorms)) {
    staff.set(dorm, await readAssetStaff(db, dorm, day));
  }
  return staff;
}

/**
 * One page of the damage reports an account may see, cancelled ones left
 * out: for asset staff those they are responsible for first, then the
 * open ones, then the newest.
 */
export async function readDamageList(
  db: Database,
  account: AccountForAccess,
  day: string,
  page: number,
): Promise<DamageList> {
  const reach = await damageReach(db, account, day);
  if (reach === null) return EMPTY;
  const mine = await ownTurn(db, account, day);
  const rights = await rightsOf(db, account, day);
  const open = sql`(${dormDamageReports.status} = 'open')`;
  const found = await db
    .select({
      report: dormDamageReports,
      isMine: sql<boolean>`${mine ?? sql`false`}`,
    })
    .from(dormDamageReports)
    .where(and(reach, ne(dormDamageReports.status, "cancelled")))
    .orderBy(
      ...(mine ? [desc(mine)] : []),
      desc(open),
      desc(dormDamageReports.reportedAt),
      desc(dormDamageReports.id),
    )
    .limit(DAMAGE_PAGE_SIZE + 1)
    .offset((page - 1) * DAMAGE_PAGE_SIZE);
  const shown = found.slice(0, DAMAGE_PAGE_SIZE);
  const photos = await photosOf(
    db,
    shown.map(({ report }) => report.id),
  );
  const staff = await staffOf(
    db,
    shown.map(({ report }) => report.dorm),
    day,
  );
  const photo = (reportId: string, side: "damage" | "repair") => {
    const row = photos.find(
      (one) => one.reportId === reportId && one.side === side,
    );
    if (!row) return null;
    return {
      id: row.id,
      isKept: row.photoKey !== null && row.removedAt === null,
      name: row.name,
      sentAt: shownMoment(row.sentAt),
    };
  };
  const cards = shown.map(({ report, isMine }) => ({
    id: report.id,
    dorm: report.dorm,
    floor: report.floor,
    placeKind: report.placeKind,
    placeName: report.placeName,
    asset: report.asset,
    level: report.level,
    note: report.note,
    status: report.status,
    canRepair: report.status === "open" && rights(report).canRepair,
    canCancel: report.status === "open" && rights(report).canCancel,
    damage: photo(report.id, "damage"),
    repair: photo(report.id, "repair"),
    responsible:
      report.status === "open"
        ? responsibleStaff(report, staff.get(report.dorm) ?? []).map(
            (one) => one.name,
          )
        : [],
    isMine,
  }));
  return { cards, page, hasMore: found.length > DAMAGE_PAGE_SIZE };
}
