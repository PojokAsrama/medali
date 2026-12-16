import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import type { AssignmentKey } from "./assignment-key";
import { chooseMentor } from "./choose-mentor";
import { DRAFT_CHANGED } from "./refusals";
import { addTestDraft, formTestDraft, testDraftOf } from "./test-drafts";
import {
  addTestActor,
  addTestKey,
  addTestMentor,
  addTestProgram,
  addTestStudents,
} from "./test-records";

/*
 * The log of a penetapan cannot be emptied, so no rows are removed after
 * a check: each one uses an angkatan and a Tahapan of its own, and the
 * database is dropped at the end.
 */
const own = withOwnTestDatabase("ubahdraf");

const PERIOD_YEAR = 6257;

/** The penetapan of a Tahapan in the period of this file. */
function keyOf(db: Database, stage: number): Promise<AssignmentKey> {
  return addTestKey(db, PERIOD_YEAR, stage);
}

/** A draft at version 1, its first group and two mentors to choose from. */
async function addDraftAndMentors(
  db: Database,
  key: AssignmentKey,
  year: number,
  firstNim: number,
  tag: string,
) {
  const { actor } = await addTestDraft(db, key, year, firstNim, tag);
  const [group] = (await testDraftOf(db, key)).groups;
  if (!group) throw new Error("The draft has no group.");
  const first = await addTestMentor(db, { name: `Pengasuh ${tag} Satu` });
  const second = await addTestMentor(db, { name: `Pengasuh ${tag} Dua` });
  const other = await addTestActor(db, ["head_of_unit"], `Kepala ${tag}`);
  return { actor, other, groupId: group.id, first, second };
}

function actionsOf(db: Database, key: AssignmentKey): Promise<string[]> {
  return testDraftOf(db, key).then((draft) =>
    draft.log.map((line) => line.action),
  );
}

describe("two people who change one draft at the same moment", () => {
  it("saves the first choice of a mentor: the second waits and is told the draft changed", async () => {
    const key = await keyOf(own.db, 1);
    const made = await addDraftAndMentors(
      own.db,
      key,
      2057,
      9957000001,
      "UJIBARENG",
    );
    const choice = { ...key, version: 1, groupId: made.groupId };

    const both = await own.atOnce(
      (db) => chooseMentor(db, made.actor, { ...choice, mentorId: made.first }),
      (db) =>
        chooseMentor(db, made.other, { ...choice, mentorId: made.second }),
    );

    expect(both.sooner).toEqual({ ok: true, value: null });
    expect(both.later).toEqual(DRAFT_CHANGED);
    const draft = await testDraftOf(own.db, key);
    expect(draft).toMatchObject({ version: 2, savedBy: "Pegawai UJIBARENG" });
    const saved = draft.groups.find((group) => group.id === made.groupId);
    expect(saved?.mentor).toMatchObject({ id: made.first });
    expect(await actionsOf(own.db, key)).toEqual([
      "draft_saved",
      "groups_formed",
    ]);
  });

  it("forms the groups again once: a choice sent at the same moment waits and is told the draft changed", async () => {
    const key = await keyOf(own.db, 2);
    const made = await addDraftAndMentors(
      own.db,
      key,
      2058,
      9958000001,
      "UJIULANG",
    );
    const forming = { ...key, version: 1 };

    const both = await own.atOnce<{ ok: boolean }>(
      (db) => formTestDraft(db, made.actor, forming),
      (db) =>
        chooseMentor(db, made.other, {
          ...key,
          version: 1,
          groupId: made.groupId,
          mentorId: made.first,
        }),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(DRAFT_CHANGED);
    const draft = await testDraftOf(own.db, key);
    expect(draft).toMatchObject({ version: 2 });
    expect(draft.groups.map((group) => group.mentor)).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe("two people who form the groups of one Tahapan at the same moment", () => {
  it("starts one draft: the second waits, is told the draft changed, and forms nothing", async () => {
    const key = await keyOf(own.db, 3);
    const program = await addTestProgram(own.db, "UJIMULAI Pajak");
    await addTestStudents(own.db, program, 30, 9959000001, {
      cohortYear: 2059,
      stage: key.stage,
    });
    const staff = await addTestActor(own.db, ["upk_staff"], "Pegawai Mulai");
    const head = await addTestActor(own.db, ["head_of_unit"], "Kepala Mulai");
    const forming = { ...key, version: 0 };

    const both = await own.atOnce(
      (db) => formTestDraft(db, staff, forming),
      (db) => formTestDraft(db, head, forming),
    );

    expect(both.sooner).toEqual({ ok: true, value: 1 });
    expect(both.later).toEqual(DRAFT_CHANGED);
    const draft = await testDraftOf(own.db, key);
    expect(draft).toMatchObject({ version: 1, savedBy: "Pegawai Mulai" });
    expect(draft.groups).toHaveLength(1);
    expect(await actionsOf(own.db, key)).toEqual(["groups_formed"]);
  });
});
