import type { Database } from "@/db/connect";
import type { AssignmentKey } from "./assignment-key";
import { chooseOldGroups } from "./choose-old-groups";
import { fillDraftMentors } from "./fill-draft-mentors";
import { fixRegrouping } from "./fix-regrouping";
import type { OldGroupChoice } from "./old-groups-input";
import { readPlaceableStudents } from "./placeable-students";
import { type GroupToSave, replaceDraft } from "./replace-draft";
import {
  addFixedTestDraft,
  type TestDraft,
  testDraftOf,
  testGroupsOf,
} from "./test-drafts";
import { testLiveIdOf } from "./test-live-groups";
import { addTestKey, addTestMentor, type TestActor } from "./test-records";
import { EVERY_ROW } from "./visible-assignments";

/** A fixed penetapan with three groups in force, and one regrouping started. */
export interface TestRegrouping extends TestDraft {
  head: TestActor;
  /** The first regrouping after the penetapan `key` names. */
  regroupKey: AssignmentKey;
  /** The two kelompok of 30 of the large program studi, by number. */
  first: string;
  second: string;
  /** The kelompok of 20 of the small program studi. */
  third: string;
}

/** The three groups in force of `addFixedTestDraft`, none chosen yet. */
export async function addTestGroupsInForce(
  db: Database,
  periodYear: number,
  firstNim: number,
  tag: string,
): Promise<TestRegrouping> {
  const key = await addTestKey(db, periodYear);
  const fixed = await addFixedTestDraft(db, key, 2041, firstNim, tag);
  const [one, two] = await testGroupsOf(db, key, fixed.large);
  const [three] = await testGroupsOf(db, key, fixed.small);
  if (!one || !two || !three) throw new Error("A test group is missing.");
  return {
    ...fixed,
    regroupKey: { ...key, round: 1 },
    first: await testLiveIdOf(db, one.id),
    second: await testLiveIdOf(db, two.id),
    third: await testLiveIdOf(db, three.id),
  };
}

/** Saves which groups the regrouping forms anew, from the version shown. */
export async function chooseTestGroups(
  db: Database,
  { actor, regroupKey }: TestRegrouping,
  choices: OldGroupChoice[],
  version = 0,
): Promise<void> {
  const input = { ...regroupKey, version, choices };
  const chosen = await chooseOldGroups(db, actor, input);
  if (!chosen.ok) throw new Error(chosen.error);
}

/** The version the draft of a regrouping stands at. */
export async function testVersionOf(
  db: Database,
  key: AssignmentKey,
): Promise<number> {
  return (await testDraftOf(db, key)).version;
}

/**
 * Forms the new groups of a regrouping from the members it needs, one
 * group for each program studi, with no mentor, as a file would.
 */
export async function formTestRegrouping(
  db: Database,
  { actor }: Pick<TestRegrouping, "actor">,
  key: AssignmentKey,
): Promise<void> {
  const version = await testVersionOf(db, key);
  const formed = await replaceDraft(
    db,
    actor,
    { ...key, version },
    async (tx) => {
      const { needed } = await readPlaceableStudents(tx, EVERY_ROW, key);
      const groups = new Map<number, GroupToSave>();
      for (const { id, studyProgramId, entryPath } of needed) {
        const group = groups.get(studyProgramId) ?? {
          studyProgramId,
          entryPath,
          number: 1,
          name: `Baru ${key.round} ${studyProgramId}`,
          studentIds: [],
        };
        group.studentIds.push(id);
        groups.set(studyProgramId, group);
      }
      return { ok: true, value: [...groups.values()] };
    },
  );
  if (!formed.ok) throw new Error(formed.error);
}

/**
 * Two old groups, `first` with last meeting 2 and `third` with 1, formed
 * anew into one group each and fixed on a day: `second` is left alone.
 */
export async function fixTestRegrouping(
  db: Database,
  made: TestRegrouping,
  day: string,
): Promise<void> {
  await chooseTestGroups(db, made, [
    { groupId: made.first, lastMeeting: 2 },
    { groupId: made.third, lastMeeting: 1 },
  ]);
  await formTestRegrouping(db, made, made.regroupKey);
  await fixFormedRegrouping(db, made, made.regroupKey, day);
}

/** Gives every formed group a mentor of its own, and fixes them. */
export async function fixFormedRegrouping(
  db: Database,
  { actor, head }: Pick<TestRegrouping, "actor" | "head">,
  key: AssignmentKey,
  day: string,
): Promise<void> {
  const { groups } = await testDraftOf(db, key);
  for (const group of groups) {
    await addTestMentor(db, { name: `Pengasuh ${group.name}` });
  }
  const filled = await fillDraftMentors(db, actor, {
    ...key,
    version: await testVersionOf(db, key),
  });
  if (!filled.ok) throw new Error(filled.error);
  const fixed = await fixRegrouping(
    db,
    head,
    {
      ...key,
      version: await testVersionOf(db, key),
      decreeNumber: `KEP-ROMBAK-${key.round}`,
      effectiveOn: null,
      reason: "Kelas akademik berubah.",
    },
    day,
  );
  if (!fixed.ok) throw new Error(fixed.error);
}
