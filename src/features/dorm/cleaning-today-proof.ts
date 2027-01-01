import { and, asc, eq, sql } from "drizzle-orm";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormCleaningDuties, dormCleaningPlaces, dormRooms } from "@/db/schema";
import type { CleaningStatus } from "./cleaning-ids";
import { type DutyProof, NO_PROOF } from "./cleaning-photo";
import type { ProofHours } from "./cleaning-proof-hours";
import { readProofHours } from "./cleaning-proof-hours-store";
import {
  type RoomResident,
  readProofs,
  readRoomResidentNames,
} from "./cleaning-proof-store";
import { readResidentRoom } from "./cleaning-resident";
import {
  DUTY_ROOM_NUMBER,
  DUTY_SHOWN,
  PLACE_OF_DUTY,
  ROOM_OF_DUTY,
} from "./cleaning-schedule";
import { mayOnOwnFloor } from "./floor-switches";
import { readStudentDorm } from "./student-dorm";

/** A duty of the resident's room today, with what was sent for it. */
export interface TodayDuty {
  id: string;
  /** The place cleaned, or null for the room's own room. */
  place: string | null;
  roomNumber: string;
  status: CleaningStatus;
  proof: DutyProof;
}

/** "Kirim bukti pembersihan": the room's duties today and its residents to tick. */
export interface TodayProofs {
  duties: TodayDuty[];
  residents: RoomResident[];
  /** The hours of sending proof in the resident's dorm today. */
  hours: ProofHours;
}

async function readDutiesOn(db: Database, roomId: string, today: string) {
  return db
    .select({
      id: dormCleaningDuties.id,
      place: dormCleaningPlaces.name,
      roomNumber: DUTY_ROOM_NUMBER,
      status: dormCleaningDuties.status,
    })
    .from(dormCleaningDuties)
    .leftJoin(dormCleaningPlaces, PLACE_OF_DUTY)
    .leftJoin(dormRooms, ROOM_OF_DUTY)
    .where(
      and(
        eq(dormCleaningDuties.roomId, roomId),
        eq(dormCleaningDuties.day, today),
        DUTY_SHOWN,
      ),
    )
    .orderBy(
      sql`${dormCleaningPlaces.name} asc nulls last`,
      asc(dormCleaningDuties.id),
    );
}

/**
 * The duties the room of a resident has on `today`, the day on campus,
 * each with its photo before and photo after, the residents of the
 * room, and the hours of sending proof in its dorm today. Null for an account without the right to send proof, for a
 * student who lives in no dorm or has no room, and for a room without a
 * duty today.
 */
export async function readTodayProofs(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  today: string,
): Promise<TodayProofs | null> {
  const action = "send_dorm_cleaning_proof";
  if (!(await mayOnOwnFloor(db, account, action, today))) return null;
  if (account.studentId === null) return null;
  const dorm = await readStudentDorm(db, account.studentId, today);
  if (dorm === null) return null;
  const room = await readResidentRoom(db, account.studentId, dorm);
  if (!room) return null;
  const duties = await readDutiesOn(db, room.id, today);
  if (duties.length === 0) return null;
  const [proofs, residents, hours] = await Promise.all([
    readProofs(
      db,
      duties.map((duty) => duty.id),
    ),
    readRoomResidentNames(db, { id: room.id, dorm }, today),
    readProofHours(db, dorm, today),
  ]);
  return {
    duties: duties.map((duty) => ({
      ...duty,
      proof: proofs.get(duty.id) ?? NO_PROOF,
    })),
    residents,
    hours,
  };
}
