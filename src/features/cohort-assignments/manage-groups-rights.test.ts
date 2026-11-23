import { describe, expect, it } from "vitest";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { addDraftGroup } from "./add-draft-group";
import { addDraftMember } from "./add-draft-member";
import { deleteDraftGroup } from "./delete-draft-group";
import { NOT_ALLOWED } from "./refusals";
import { renameDraftGroup } from "./rename-draft-group";
import { submitDraft } from "./save-decree";
import { addCompleteTestDraft, testDraftOf, testGroupsOf } from "./test-drafts";
import { addTestActor, type TestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const YEAR = 2037;
const FIRST_NIM = 9983400001;
const DECREE = { decreeNumber: "KEP-UJIHAK", effectiveOn: `${YEAR}-09-01` };

/** A complete draft, a student of its Pajak group and its Akuntansi group. */
async function addDraft(db: Database) {
  const draft = await addCompleteTestDraft(db, YEAR, FIRST_NIM, "UJIHAK");
  const [pajak] = await testGroupsOf(db, YEAR, draft.large);
  const [akuntansi] = await testGroupsOf(db, YEAR, draft.small);
  const studentId = pajak?.members[0]?.id;
  if (!pajak || !akuntansi || !studentId) {
    throw new Error("The draft has not the groups the check needs.");
  }
  return { ...draft, pajak, akuntansi, studentId };
}

/** The four changes to the groups of a draft, each from the given version. */
function changes(
  db: Database,
  actor: TestActor,
  draft: Awaited<ReturnType<typeof addDraft>>,
  version: number,
) {
  const key = { cohortYear: YEAR, version };
  return [
    () =>
      addDraftGroup(db, actor, {
        ...key,
        studyProgramId: draft.large,
        entryPath: "regular",
        name: "Kelompok Uji Hak",
      }),
    () =>
      renameDraftGroup(db, actor, {
        ...key,
        groupId: draft.pajak.id,
        name: "Kelompok Uji Hak",
      }),
    () => deleteDraftGroup(db, actor, { ...key, groupId: draft.pajak.id }),
    () =>
      addDraftMember(db, actor, {
        ...key,
        studentId: draft.studentId,
        toGroupId: draft.akuntansi.id,
      }),
  ];
}

const MAY_PREPARE: RoleId[] = ["upk_staff", "head_of_unit"];
const OTHER_ROLES = ROLE_IDS.filter((role) => !MAY_PREPARE.includes(role));

describe("the changes to the groups of a draft", () => {
  it.each(OTHER_ROLES)(
    "are refused to %s, and change nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        const draft = await addDraft(db);
        const other = await addTestActor(db, [role], "Akun Uji Ditolak");
        const before = await testDraftOf(db, YEAR);

        for (const change of changes(db, other, draft, 2)) {
          expect(await change()).toEqual(NOT_ALLOWED);
        }

        const after = await testDraftOf(db, YEAR);
        expect(after.version).toBe(2);
        expect(after.groups).toEqual(before.groups);
      });
    },
  );

  it("let Kepala Unit change a Diajukan draft with a mixed group, which stays Diajukan", async () => {
    await inTestDatabase(async (db) => {
      const draft = await addDraft(db);
      const head = await addTestActor(db, ["head_of_unit"], "Kepala Uji Hak");
      await addDraftMember(db, draft.actor, {
        cohortYear: YEAR,
        version: 2,
        studentId: draft.studentId,
        toGroupId: draft.akuntansi.id,
      });
      const submitted = await submitDraft(db, draft.actor, {
        cohortYear: YEAR,
        version: 3,
        ...DECREE,
      });
      expect(submitted).toEqual({ ok: true, value: null });

      const added = await addDraftGroup(db, head, {
        cohortYear: YEAR,
        version: 4,
        studyProgramId: draft.small,
        entryPath: "regular",
        name: "Kelompok Uji Baru",
      });
      const shown = await testDraftOf(db, YEAR);
      const fresh = shown.groups.find((g) => g.name === "Kelompok Uji Baru");
      const renamed = await renameDraftGroup(db, head, {
        cohortYear: YEAR,
        version: 5,
        groupId: fresh?.id ?? "",
        name: "Kelompok Uji Ganti",
      });
      const deleted = await deleteDraftGroup(db, head, {
        cohortYear: YEAR,
        version: 6,
        groupId: fresh?.id ?? "",
      });

      expect([added.ok, renamed.ok, deleted.ok]).toEqual([true, true, true]);
      const after = await testDraftOf(db, YEAR);
      expect(after).toMatchObject({ status: "submitted", version: 7 });
      expect(after.log.map((line) => [line.action, line.by])).toEqual(
        expect.arrayContaining([
          ["group_added", "Kepala Uji Hak"],
          ["group_renamed", "Kepala Uji Hak"],
          ["group_deleted", "Kepala Uji Hak"],
        ]),
      );
    });
  });
});
