import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import type { AssignmentKey } from "./assignment-key";
import { chooseMentor } from "./choose-mentor";
import { fixAssignment } from "./fix-assignment";
import { ALREADY_FIXED } from "./refusals";
import { addCompleteTestDraft, addTestDraft, testDraftOf } from "./test-drafts";
import { testLiveGroupsOf } from "./test-live-groups";
import { addTestActor, addTestKey } from "./test-records";

/*
 * The log of a penetapan cannot be emptied, so no rows are removed after
 * the check: each one uses angkatan of its own, and the database is
 * dropped at the end.
 */
const own = withOwnTestDatabase("penetapan");

const PERIOD_YEAR = 6253;

/** The penetapan of a Tahapan in the period of this file. */
function keyOf(db: Database, stage: number): Promise<AssignmentKey> {
  return addTestKey(db, PERIOD_YEAR, stage);
}

const YEAR = 2053;
const DECREE = {
  decreeNumber: "KEP-53/UJI/2053",
  effectiveOn: "2053-09-01",
};

const OTHER_YEAR = 2056;

/**
 * A draft of another Tahapan whose three groups have the mentors of the
 * three groups of a complete draft. Each choice raises its version by 1.
 */
async function addDraftWithMentorsOf(
  db: Database,
  key: AssignmentKey,
  otherKey: AssignmentKey,
) {
  const { actor } = await addTestDraft(
    db,
    otherKey,
    OTHER_YEAR,
    9956000001,
    "UJIDUAANGKATAN",
  );
  const taken = (await testDraftOf(db, key)).groups;
  const groups = (await testDraftOf(db, otherKey)).groups;
  let version = 1;
  for (const [place, group] of groups.entries()) {
    const chosen = await chooseMentor(db, actor, {
      ...otherKey,
      version,
      groupId: group.id,
      mentorId: taken[place]?.mentor?.id ?? null,
    });
    if (!chosen.ok) throw new Error(chosen.error);
    version += 1;
  }
  return version;
}

describe("two people who fix one penetapan at the same moment", () => {
  it("fixes it once: the second waits, is refused, and adds no group", async () => {
    const key = await keyOf(own.db, 1);
    await addCompleteTestDraft(own.db, key, YEAR, 9953000001, "UJISERENTAK");
    const head = await addTestActor(own.db, ["head_of_unit"], "Kepala Satu");
    const other = await addTestActor(own.db, ["head_of_unit"], "Kepala Dua");
    const input = { ...key, version: 2, ...DECREE };

    const both = await own.atOnce(
      (db) => fixAssignment(db, head, input),
      (db) => fixAssignment(db, other, input),
    );

    expect(both.sooner).toEqual({ ok: true, value: null });
    expect(both.later).toEqual(ALREADY_FIXED);
    expect(await testLiveGroupsOf(own.db, YEAR)).toHaveLength(3);
    const fixed = await testDraftOf(own.db, key);
    expect(fixed).toMatchObject({ status: "fixed", savedBy: "Kepala Satu" });
    const fixes = fixed.log.filter((line) => line.action === "fixed");
    expect(fixes).toHaveLength(1);
  });
});

describe("two Tahapan with the same mentors that are fixed at the same moment", () => {
  it("fixes both, and gives the mentors groups of the two angkatan", async () => {
    const year = 2055;
    const key = await keyOf(own.db, 2);
    const otherKey = await keyOf(own.db, 3);
    await addCompleteTestDraft(own.db, key, year, 9955000001, "UJIDUA");
    const version = await addDraftWithMentorsOf(own.db, key, otherKey);
    const head = await addTestActor(own.db, ["head_of_unit"], "Kepala Tiga");
    const decree = {
      decreeNumber: "KEP-55/UJI/2055",
      effectiveOn: DECREE.effectiveOn,
    };

    const both = await own.atOnce(
      (db) => fixAssignment(db, head, { ...key, version: 2, ...decree }),
      (db) => fixAssignment(db, head, { ...otherKey, version, ...decree }),
    );

    expect(both.sooner).toEqual({ ok: true, value: null });
    expect(both.later).toEqual({ ok: true, value: null });
    expect(await testLiveGroupsOf(own.db, year)).toHaveLength(3);
    expect(await testLiveGroupsOf(own.db, OTHER_YEAR)).toHaveLength(3);
  });
});
