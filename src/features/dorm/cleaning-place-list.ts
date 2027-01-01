import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormCleaningPlaces, dormRooms } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";

/** A cleaning place as the schedule names it. */
export interface CleaningPlace {
  id: string;
  dorm: DormId;
  name: string;
}

/** Where a place starts in the order of its floor. */
export interface PlaceStart {
  floor: number;
  /** The room that holds it first; null once that room is removed. */
  firstRoomId: string | null;
  firstRoomNumber: string | null;
  /** The day it starts there: the first on or after it the places move. */
  startsOn: string;
}

/** A place of the list, with its start, or null until staff give it one. */
export interface ListedPlace extends CleaningPlace {
  start: PlaceStart | null;
}

const LISTED = {
  id: dormCleaningPlaces.id,
  dorm: dormCleaningPlaces.dorm,
  name: dormCleaningPlaces.name,
  floor: dormCleaningPlaces.floor,
  firstRoomId: dormCleaningPlaces.firstRoomId,
  firstRoomNumber: dormRooms.number,
  startsOn: dormCleaningPlaces.startsOn,
};

type ListedRow = CleaningPlace & {
  floor: number | null;
  firstRoomId: string | null;
  firstRoomNumber: string | null;
  startsOn: string | null;
};

function listedPlace(row: ListedRow): ListedPlace {
  const { id, dorm, name, floor, startsOn } = row;
  const { firstRoomId, firstRoomNumber } = row;
  if (floor === null || startsOn === null) {
    return { id, dorm, name, start: null };
  }
  const start = { floor, firstRoomId, firstRoomNumber, startsOn };
  return { id, dorm, name, start };
}

/** The places of some dorms that are not removed, by dorm and by name. */
export async function readCleaningPlaces(
  db: Database,
  dorms: readonly DormId[],
): Promise<ListedPlace[]> {
  const rows = await db
    .select(LISTED)
    .from(dormCleaningPlaces)
    .leftJoin(dormRooms, eq(dormRooms.id, dormCleaningPlaces.firstRoomId))
    .where(
      and(
        inArray(dormCleaningPlaces.dorm, [...dorms]),
        isNull(dormCleaningPlaces.deletedAt),
      ),
    )
    .orderBy(
      asc(dormCleaningPlaces.dorm),
      asc(sql`lower(${dormCleaningPlaces.name})`),
    );
  return rows.map(listedPlace);
}
