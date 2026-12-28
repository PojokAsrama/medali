import type { Database } from "@/db/connect";
import { accountRoles, accounts, dormResidentChoices } from "@/db/schema";
import { addTestRoom } from "@/dorms/test-records";
import type { FileStore } from "@/files/file-store";
import type { DamageFields } from "./damage-input";
import { DAMAGE_PHOTO_FILE_NAMES } from "./damage-words";
import { sendDamageReport } from "./send-damage-report";
import { addTestResidents } from "./test-leave";
import { addTestActor } from "./test-records";

/* Made-up residents, rooms and damage for the checks of damage reports. */

export const DAMAGE_AT = new Date("2026-10-13T08:00:00+07:00");

/** Bytes that start as a JPEG does. It is a picture of nobody. */
export function damagePhoto() {
  return {
    name: DAMAGE_PHOTO_FILE_NAMES.damage,
    bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]),
  };
}

export function damageFields(values: Partial<DamageFields> = {}): DamageFields {
  return {
    floor: "2",
    placeKind: "shared",
    room: "",
    area: "Ruang jemur",
    asset: "AC",
    otherAsset: "",
    level: "minor",
    note: "",
    receiver: "",
    ...values,
  };
}

/** Gives a resident an account with BAM - Aset & Logistik. */
export async function makeAssetStaff(
  db: Database,
  studentId: string,
): Promise<void> {
  const [account] = await db
    .insert(accounts)
    .values({ name: "Aset Uji", studentId })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  await db
    .insert(accountRoles)
    .values({ accountId: account.id, role: "bam_asset" });
}

/** Two residents of one dorm, a room on floor 2 there, and their reporting. */
export async function addDamageSetting(
  db: Database,
  store: FileStore,
  setting: { year: number; program: string; nims: [string, string] },
  room: string,
) {
  const [first, second] = await addTestResidents(
    db,
    setting.year,
    setting.program,
    setting.nims,
  );
  if (!first || !second) throw new Error("The residents were not added.");
  // Placed by hand, so both live in the dorm of the room.
  const manager = await addTestActor(db, "Pengelola Uji Rusak", [
    "dorm_manager",
  ]);
  await db.insert(dormResidentChoices).values(
    [first, second].map(({ studentId }) => ({
      studentId,
      dorm: "cipta_bakti" as const,
      setBy: manager.id,
      setAt: DAMAGE_AT,
    })),
  );
  await addTestRoom(db, { number: room, floor: 2 });
  const report = (
    actor: typeof first,
    values: Partial<DamageFields> = {},
    id: string = crypto.randomUUID(),
  ) =>
    sendDamageReport(
      db,
      store,
      actor,
      id,
      damageFields(values),
      damagePhoto(),
      DAMAGE_AT,
    );
  return { first, second, report };
}
