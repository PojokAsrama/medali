import type { Database } from "@/db/connect";
import type { AssignmentKey } from "./assignment-key";
import { chooseOldGroups } from "./choose-old-groups";
import type { OldGroupChoice } from "./old-groups-input";
import { addFixedTestDraft, type TestDraft, testGroupsOf } from "./test-drafts";
import { testLiveIdOf } from "./test-live-groups";
import { addTestKey, type TestActor } from "./test-records";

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
