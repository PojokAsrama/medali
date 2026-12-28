import { and, asc, eq } from "drizzle-orm";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { rolesOf, saveBamRoles } from "@/features/accounts/save-bam-roles";
import { nameKey } from "@/features/dorm/damage-input";
import type { Place } from "@/features/dorm/damage-words";
import type { Database } from "./connect";
import {
  accounts,
  dormDamagePhotos,
  dormDamageReports,
  dormRoomPlaces,
  dormRooms,
  students,
} from "./schema";

/** The room whose first resident holds BAM - Aset & Logistik, on floor 2. */
const STAFF_ROOM = "201";
/** The room whose first resident reports, on floor 1. */
const REPORTER_ROOM = "102";

/** The first resident, by NIM, of a room of a dorm who has an account. */
async function residentOf(db: Database, dorm: DormId, room: string) {
  const [first] = await db
    .select({ accountId: accounts.id, studentId: students.id })
    .from(dormRoomPlaces)
    .innerJoin(dormRooms, eq(dormRooms.id, dormRoomPlaces.roomId))
    .innerJoin(students, eq(students.id, dormRoomPlaces.studentId))
    .innerJoin(accounts, eq(accounts.studentId, students.id))
    .where(and(eq(dormRooms.dorm, dorm), eq(dormRooms.number, room)))
    .orderBy(asc(students.nim))
    .limit(1);
  return first ?? null;
}

type SampleDamage = Place & {
  asset: string;
  level: "minor" | "moderate" | "severe";
  note: string;
  hoursAgo: number;
  isRepaired?: boolean;
};

const DAMAGES: SampleDamage[] = [
  {
    floor: 1,
    placeKind: "room",
    placeName: REPORTER_ROOM,
    asset: "Lampu",
    level: "minor",
    note: "Lampu berkedip.",
    hoursAgo: 5,
  },
  {
    floor: null,
    placeKind: "outside",
    placeName: "Parkiran",
    asset: "Saluran air / bocor",
    level: "moderate",
    note: "",
    hoursAgo: 28,
  },
  {
    floor: 2,
    placeKind: "shared",
    placeName: "Ruang jemur",
    asset: "Pintu",
    level: "severe",
    note: "Engsel lepas.",
    hoursAgo: 72,
    isRepaired: true,
  },
];

async function addSampleDamage(
  db: Database,
  dorm: DormId,
  damage: SampleDamage,
  people: { reporter: string; staff: string },
  now: Date,
): Promise<void> {
  const { hoursAgo, isRepaired = false, ...report } = damage;
  const reportedAt = new Date(now.getTime() - hoursAgo * 3_600_000);
  const id = crypto.randomUUID();
  await db.insert(dormDamageReports).values({
    ...report,
    id,
    dorm,
    placeKey: nameKey(report.placeName),
    assetKey: nameKey(report.asset),
    status: isRepaired ? "repaired" : "open",
    reportedBy: people.reporter,
    receiverId: report.placeKind === "outside" ? people.staff : null,
    reportedAt,
  });
  await db.insert(dormDamagePhotos).values({
    reportId: id,
    side: "damage",
    sentBy: people.reporter,
    sentAt: reportedAt,
  });
  if (!isRepaired) return;
  await db.insert(dormDamagePhotos).values({
    reportId: id,
    side: "repair",
    sentBy: people.staff,
    sentAt: new Date(reportedAt.getTime() + 3_600_000),
  });
}

/**
 * Gives BAM - Aset & Logistik to one resident of each dorm, logged as
 * given by `by`, and adds made-up damage reports there: one open in a
 * room, one open outside and one repaired. Their photos have no file
 * yet. Runs after the residents are placed in their rooms.
 */
export async function addSampleDormDamage(
  db: Database,
  by: string,
): Promise<void> {
  const now = new Date();
  for (const dorm of DORM_IDS) {
    const staff = await residentOf(db, dorm, STAFF_ROOM);
    const reporter = await residentOf(db, dorm, REPORTER_ROOM);
    if (!staff || !reporter) {
      throw new Error(`No sample residents can report damage in ${dorm}.`);
    }
    const before = await rolesOf(db, staff.accountId);
    await saveBamRoles(db, staff.accountId, before, ["bam_asset"], by);
    const people = { reporter: reporter.studentId, staff: staff.studentId };
    for (const damage of DAMAGES) {
      await addSampleDamage(db, dorm, damage, people, now);
    }
  }
}
