// Sample NIMs of this file: 9986991000 to 9986991099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { counsellingSharings } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { changeSharingAsCounsellor } from "./publish-sharing";
import { readPublishedList } from "./published-list";
import { PUBLISHED_PAGE_SIZE } from "./published-view";
import { addTestActor } from "./test-consents";
import { addTestScreening } from "./test-screenings";
import {
  approveTestSharing,
  PUBLISHED_AT,
  publishTestSharing,
} from "./test-shared";
import { addSharingStudent } from "./test-sharings";

const inTestDatabase = withTestDatabase();

const PROGRAM = "Prodi Uji Daftar Publikasi";

// Rabu 21 October 2026, 11:00 on campus.
const LATER = new Date("2026-10-21T04:00:00Z");

describe("Daftar Mahasiswa yang Dipublikasikan", () => {
  it("lists a published student with name, NIM, program, the roles named, the data, the shared level and the date", async () => {
    await inTestDatabase(async (db) => {
      const people = await addSharingStudent(db, `${PROGRAM} 1`, "9986991001");
      await addTestScreening(db, people.studentId, people.counsellor.id, {
        level: "moderate",
      });
      await publishTestSharing(db, people, {
        data: ["level", "counselling"],
        recipients: ["mentor", "head_of_unit"],
      });

      expect(await readPublishedList(db, people.counsellor, 1)).toEqual({
        rows: [
          {
            studentId: people.studentId,
            name: "Mahasiswa Uji Konseling 1",
            nim: "9986991001",
            program: `${PROGRAM} 1`,
            recipients: ["head_of_unit", "mentor"],
            data: ["level", "counselling"],
            level: "moderate",
            publishedAt: PUBLISHED_AT,
          },
        ],
        matching: 1,
        page: 1,
      });
    });
  });

  it("reads no level that was not shared", async () => {
    await inTestDatabase(async (db) => {
      const people = await addSharingStudent(db, `${PROGRAM} 2`, "9986991002");
      await addTestScreening(db, people.studentId, people.counsellor.id, {
        level: "severe",
      });
      await publishTestSharing(db, people, {
        data: ["counselling"],
        recipients: ["mentor"],
      });

      const list = await readPublishedList(db, people.counsellor, 1);

      expect(list?.rows[0]?.level).toBeNull();
    });
  });

  it("leaves out a sharing not yet published, and one Konselor withdrew", async () => {
    await inTestDatabase(async (db) => {
      const approved = await addSharingStudent(
        db,
        `${PROGRAM} 3`,
        "9986991003",
      );
      await approveTestSharing(db, approved, {
        data: ["counselling"],
        recipients: ["mentor"],
      });
      const withdrawn = await addSharingStudent(
        db,
        `${PROGRAM} 4`,
        "9986991004",
      );
      const sharing = await publishTestSharing(db, withdrawn, {
        data: ["counselling"],
        recipients: ["mentor"],
      });
      const before = await readPublishedList(db, withdrawn.counsellor, 1);
      expect(before?.matching).toBe(1);

      const outcome = await changeSharingAsCounsellor(
        db,
        withdrawn.counsellor,
        withdrawn.studentId,
        "cancel",
        sharing.id,
        sharing.version,
        LATER,
      );

      expect(outcome.kind).toBe("kept");
      expect(await readPublishedList(db, withdrawn.counsellor, 1)).toEqual({
        rows: [],
        matching: 0,
        page: 1,
      });
    });
  });

  it("puts the latest published first, then by name", async () => {
    await inTestDatabase(async (db) => {
      const share = {
        data: ["counselling" as const],
        recipients: ["mentor" as const],
      };
      const older = await addSharingStudent(db, `${PROGRAM} 6`, "9986991006");
      const newer = await addSharingStudent(db, `${PROGRAM} 7`, "9986991007");
      const olderSharing = await publishTestSharing(db, older, share);
      await publishTestSharing(db, newer, share);
      await db
        .update(counsellingSharings)
        .set({ publishedAt: new Date(PUBLISHED_AT.getTime() - 60_000) })
        .where(eq(counsellingSharings.id, olderSharing.id));

      const list = await readPublishedList(db, older.counsellor, 1);

      expect(list?.rows.map((row) => row.nim)).toEqual([
        "9986991007",
        "9986991006",
      ]);
    });
  });

  it("shows 20 to a page, and keeps a page past the end on the last", async () => {
    await inTestDatabase(async (db) => {
      const share = {
        data: ["counselling" as const],
        recipients: ["mentor" as const],
      };
      const people = [];
      for (let place = 0; place <= PUBLISHED_PAGE_SIZE; place += 1) {
        const nim = `99869910${String(10 + place).padStart(2, "0")}`;
        const student = await addSharingStudent(db, `${PROGRAM} ${nim}`, nim);
        await publishTestSharing(db, student, share);
        people.push(student);
      }
      const counsellor = people[0]?.counsellor;
      if (!counsellor) throw new Error("No Konselor added.");

      const first = await readPublishedList(db, counsellor, 1);
      const last = await readPublishedList(db, counsellor, 9);

      expect(first?.matching).toBe(PUBLISHED_PAGE_SIZE + 1);
      expect(first?.rows).toHaveLength(PUBLISHED_PAGE_SIZE);
      expect(last?.page).toBe(2);
      expect(last?.rows).toHaveLength(1);
    });
    // 21 students, each with a consent, a session and a sharing.
  }, 30_000);

  it("gives nothing to an account without the right", async () => {
    await inTestDatabase(async (db) => {
      const people = await addSharingStudent(db, `${PROGRAM} 5`, "9986991005");
      await publishTestSharing(db, people, {
        data: ["counselling"],
        recipients: ["head_of_unit"],
      });
      for (const role of ["head_of_unit", "director", "mentor"] as const) {
        const actor = await addTestActor(db, `Uji ${role}`, [role]);
        expect(await readPublishedList(db, actor, 1)).toBeNull();
      }
    });
  });
});
