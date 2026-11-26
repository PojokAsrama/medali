import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormFloorCommanderChoices } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import type { CommanderChoice } from "./commander-input";
import {
  NOT_A_FLOOR_ROOM,
  NOT_COMMANDER_CHANGER,
  PAST_DAY,
} from "./commander-messages";
import { readFloorCommander } from "./commander-rooms";

/**
 * "Ganti" of "Komandan lantai": makes a room the commander room of its
 * floor on a date, so the rotation goes on from it, kept with who chose
 * it and when. Refused for an account that may not change commander
 * rooms, for a date before today on campus, and for a room that has no
 * residents on that floor on that date.
 */
export async function chooseCommanderRoom(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  choice: CommanderChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!may(actor.roles, "change_floor_commanders")) {
    return NOT_COMMANDER_CHANGER;
  }
  if (choice.day < campusDay(moment)) return PAST_DAY;
  const floor = await readFloorCommander(db, choice.floor, choice.day);
  if (!floor.rooms.includes(choice.room)) return NOT_A_FLOOR_ROOM;
  await db.insert(dormFloorCommanderChoices).values({
    ...choice.floor,
    day: choice.day,
    room: choice.room,
    chosenBy: actor.id,
    chosenAt: WRITTEN_NOW,
  });
  return { ok: true, value: null };
}
