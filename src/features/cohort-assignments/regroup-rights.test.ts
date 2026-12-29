// Sample Tahun akademik of this file: 8114 to 8114.
import { describe, expect, it } from "vitest";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { cancelAssignment } from "./cancel-assignment";
import { chooseOldGroups } from "./choose-old-groups";
import { fillDraftMentors } from "./fill-draft-mentors";
import { fixAssignment } from "./fix-assignment";
import { NOT_ALLOWED, NOT_ALLOWED_TO_FIX } from "./refusals";
import { readClassSplit, saveClassGroups } from "./save-class-groups";
import { saveDecree, submitDraft } from "./save-decree";
import { saveGroupFile } from "./save-group-file";
import { testDraftOf } from "./test-drafts";
import { addTestActor, type TestActor } from "./test-records";
import {
  addTestGroupsInForce,
  chooseTestGroups,
  fixFormedRegrouping,
  formTestRegrouping,
  type TestRegrouping,
} from "./test-regroup";

const inTestDatabase = withTestDatabase();

const MAY_PREPARE: RoleId[] = ["upk_staff", "head_of_unit"];
const DAY = "2041-10-20";

/** One account for each role that may not do a step. */
function othersThan(db: Database, allowed: RoleId[]): Promise<TestActor[]> {
  const others = ROLE_IDS.filter((role) => !allowed.includes(role));
  return Promise.all(
    others.map((role) => addTestActor(db, [role], `Uji ${role}`)),
  );
}

async function addFormed(db: Database): Promise<TestRegrouping> {
  const made = await addTestGroupsInForce(db, 8114, 9995140001, "UJIROMBAK4");
  await chooseTestGroups(db, made, [{ groupId: made.third, lastMeeting: 1 }]);
  await formTestRegrouping(db, made, made.regroupKey);
  return made;
}

function decreeOf(key: TestRegrouping["regroupKey"], version: number) {
  return {
    ...key,
    version,
    decreeNumber: "KEP-UJI",
    effectiveOn: null,
    reason: "Kelas berubah.",
  };
}

describe("the steps of a perombakan", () => {
  it("are refused to every role that may not prepare one, and change nothing", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFormed(db);
      const before = await testDraftOf(db, made.regroupKey);
      const { version } = before;
      const key = { ...made.regroupKey, version };
      const decree = decreeOf(made.regroupKey, version);
      const choices = [{ groupId: made.first, lastMeeting: 0 }];
      const file = { name: "kelompok.csv", bytes: new Uint8Array() };

      for (const actor of await othersThan(db, MAY_PREPARE)) {
        const answers = [
          await chooseOldGroups(db, actor, { ...key, choices }),
          await readClassSplit(db, actor, key),
          await saveClassGroups(db, actor, key, ""),
          await saveGroupFile(db, actor, key, file),
          await fillDraftMentors(db, actor, key),
          await saveDecree(db, actor, decree),
          await submitDraft(db, actor, decree),
        ];
        for (const answer of answers) expect(answer).toEqual(NOT_ALLOWED);
      }
      expect(await testDraftOf(db, made.regroupKey)).toEqual(before);
    });
  });

  it("are fixed and cancelled by Kepala Unit only", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFormed(db);
      const others = await othersThan(db, ["head_of_unit"]);
      const draft = await testDraftOf(db, made.regroupKey);
      const decree = decreeOf(made.regroupKey, draft.version);
      for (const actor of others) {
        const refused = await fixAssignment(db, actor, decree);
        expect(refused).toEqual(NOT_ALLOWED_TO_FIX);
      }

      await fixFormedRegrouping(db, made, made.regroupKey, DAY);
      const fixed = await testDraftOf(db, made.regroupKey);
      const key = { ...made.regroupKey, version: fixed.version };
      for (const actor of others) {
        const refused = await cancelAssignment(db, actor, key);
        expect(refused).toEqual(NOT_ALLOWED_TO_FIX);
      }
      expect(await testDraftOf(db, made.regroupKey)).toEqual(fixed);
      const done = await cancelAssignment(db, made.head, key);
      expect(done).toEqual({ ok: true, value: null });
    });
  });
});
