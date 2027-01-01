import { and, asc, inArray, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormCleaningPlaces } from "@/db/schema";
import type { Parsed } from "@/parsed";
import {
  CLEANING_NOT_ALLOWED,
  JOIN_MISSING,
  JOIN_OTHER_FLOOR,
  PLACE_NOT_FOUND,
} from "./cleaning-messages";
import { parsePlaceName } from "./cleaning-place-input";
import { writeNamed } from "./cleaning-places";
import { readHeldRooms } from "./cleaning-round-rooms";

/** What "Gabungkan" sends, not trusted. */
export interface SentJoin {
  placeId: string;
  /** The place joined to it. */
  otherId: string;
  /** The name of the one place they become. */
  name: string;
}

/** The places still on the list, held in one order until the change ends. */
async function lockPlaces(tx: Database, placeIds: string[]) {
  return tx
    .select()
    .from(dormCleaningPlaces)
    .where(
      and(
        inArray(dormCleaningPlaces.id, placeIds),
        isNull(dormCleaningPlaces.deletedAt),
      ),
    )
    .orderBy(asc(dormCleaningPlaces.id))
    .for("update");
}

async function joinIn(
  tx: Database,
  actor: Pick<Account, "id">,
  sent: SentJoin,
  today: string,
): Promise<Parsed<string>> {
  const places = await lockPlaces(tx, [sent.placeId, sent.otherId]);
  const place = places.find((each) => each.id === sent.placeId);
  const other = places.find((each) => each.id === sent.otherId);
  if (!place || !other) return PLACE_NOT_FOUND;
  const sameFloor = place.dorm === other.dorm && place.floor === other.floor;
  if (place.floor === null || !sameFloor) return JOIN_OTHER_FLOOR;
  const held = await readHeldRooms(tx, place.dorm, today);
  return writeNamed(tx, async (step) => {
    await step
      .update(dormCleaningPlaces)
      .set({
        removedFrom: daysAfter(today, 1),
        deletedAt: new Date(),
        deletedBy: actor.id,
      })
      .where(inArray(dormCleaningPlaces.id, [place.id, other.id]));
    return step
      .insert(dormCleaningPlaces)
      .values({
        dorm: place.dorm,
        name: sent.name,
        floor: place.floor,
        firstRoomId: place.firstRoomId,
        startsOn: place.startsOn,
        heldRoomId: held.get(place.id) ?? held.get(other.id) ?? null,
      })
      .returning({ name: dormCleaningPlaces.name });
  });
}

/**
 * "Gabungkan": two places of one floor become one new place, with the name
 * given and the start of the first. The two leave the list from the day
 * after `today`, the day on campus, so their duties of today and of the
 * days before stay as they were. All of it or nothing: a name another
 * place of the dorm has is refused and both places stay.
 */
export async function joinCleaningPlaces(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  sent: SentJoin,
  today = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  if (sent.otherId === "" || sent.otherId === sent.placeId) return JOIN_MISSING;
  if (!isUuid(sent.placeId) || !isUuid(sent.otherId)) return PLACE_NOT_FOUND;
  const name = parsePlaceName(sent.name);
  if (!name.ok) return name;
  return db.transaction((tx) =>
    joinIn(tx, actor, { ...sent, name: name.value }, today),
  );
}
