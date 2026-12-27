import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "./connect";
import {
  SAMPLE_CARE_ROOMS,
  SAMPLE_DORM_HEALTH_STATUSES,
} from "./sample-dorm-health-statuses";
import {
  dormCareRooms,
  dormHealthStatusChanges,
  dormHealthStatuses,
} from "./schema";
import { noteResidents } from "./seed-health-notes";
import { momentOf, sampleAccountOf } from "./seed-siku-adjustments";

/** Adds the sample care rooms, and gives the id of each by its name. */
async function addRooms(
  db: Database,
  addedBy: string,
): Promise<Map<string, string>> {
  const added = await db
    .insert(dormCareRooms)
    .values(SAMPLE_CARE_ROOMS.map((room) => ({ ...room, addedBy })))
    .returning({ id: dormCareRooms.id, name: dormCareRooms.name });
  return new Map(added.map((room) => [room.name, room.id]));
}

/**
 * Adds the sample health statuses of dorm residents, each with the log
 * lines of its setting and of what stood before it, and the care rooms, as the work of the sample Pengelola Asrama, BAM -
 * Kesehatan or Kepala Unit. The residents' kelompok pengasuhan must be
 * there already. `today` is today on campus.
 */
export async function addSampleDormHealthStatuses(
  db: Database,
  today: string,
  now: Date = new Date(),
): Promise<void> {
  const residents = await noteResidents(db);
  const setters = {
    dorm_manager: await sampleAccountOf(db, "dorm_manager"),
    bam_health: await sampleAccountOf(db, "bam_health"),
    head_of_unit: await sampleAccountOf(db, "head_of_unit"),
  };
  const rooms = await addRooms(db, setters.dorm_manager);
  for (const sample of SAMPLE_DORM_HEALTH_STATUSES) {
    const studentId = residents[sample.resident];
    if (studentId === undefined) {
      throw new Error("There are too few sample residents for the statuses.");
    }
    const changedBy = setters[sample.savedAs];
    const placeOf = (place: Pick<typeof sample, "room" | "daysAgo">) => ({
      roomId: place.room ? (rooms.get(place.room) ?? null) : null,
      changedAt: momentOf(daysAfter(today, -place.daysAgo), now),
    });
    const { status, earlier = [] } = sample;
    await db
      .insert(dormHealthStatuses)
      .values({ studentId, status, changedBy, ...placeOf(sample) });
    let before: { status: typeof status | null; roomId: string | null } = {
      status: null,
      roomId: null,
    };
    for (const place of [...earlier, sample]) {
      const { roomId, changedAt } = placeOf(place);
      await db.insert(dormHealthStatusChanges).values({
        studentId,
        statusBefore: before.status,
        roomBefore: before.roomId,
        statusAfter: place.status,
        roomAfter: roomId,
        changedBy,
        changedAt,
      });
      before = { status: place.status, roomId };
    }
  }
}
