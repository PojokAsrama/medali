// Sample Tahun akademik of this file: 7462 to 7462.
// Sample NIMs of this file: 9944300000 to 9944300099.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import {
  changePenaltyStatusAction,
  correctPenaltyAction,
  openPenaltyAction,
  openPenaltyCorrectionAction,
} from "./penalty-actions";
import { PENALTY_CORRECTED, PENALTY_OUTDATED } from "./penalty-messages";
import {
  addTestPenalty,
  penaltyAt,
  penaltyLinesOf,
} from "./test-discipline-penalties";
import {
  addNoteActor,
  addNotePeriods,
  addNoteStudents,
} from "./test-violation-notes";

const signedIn = vi.hoisted(() => ({
  db: null as Database | null,
  account: null as AccountForAccess | null,
}));

vi.mock("@/auth/current-account", () => ({
  currentAccount: async () => signedIn.account,
}));
vi.mock("@/db/database", () => ({ database: () => signedIn.db }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const inTestDatabase = withTestDatabase();

describe("changePenaltyStatusAction", () => {
  it.each([2 ** 31 - 1, 2 ** 31, 2 ** 40, -1, 0, 1.5])(
    "refuses the version %s, which the database cannot hold or never keeps, as outdated, and keeps nothing",
    async (version) => {
      await inTestDatabase(async (db) => {
        const officer = await addNoteActor(db, "Pembina Uji Aksi", [
          "discipline_officer",
        ]);
        const { studentIds } = await addNoteStudents(
          db,
          "Prodi Uji Aksi Hukuman",
          "Mahasiswa Uji Aksi Hukuman",
          ["9944300001"],
        );
        const id = await addTestPenalty(
          db,
          studentIds[0] ?? "",
          officer.id,
          "2026-10-12",
        );
        signedIn.db = db;
        signedIn.account = officer;

        const answer = await changePenaltyStatusAction(id, version, "served");

        expect(answer.error).toBe(PENALTY_OUTDATED.error);
        expect(answer.followUp).toEqual(
          expect.objectContaining({ status: "imposed", version: 1 }),
        );
        expect(await penaltyAt(db, id)).toEqual(
          expect.objectContaining({ status: "imposed", version: 1 }),
        );
        expect(await penaltyLinesOf(db, id)).toHaveLength(1);
      });
    },
  );
});

describe("openPenaltyAction", () => {
  async function addPenalty(db: Database) {
    const officer = await addNoteActor(db, "Pembina Uji Buka Rincian", [
      "discipline_officer",
    ]);
    const { studentIds } = await addNoteStudents(
      db,
      "Prodi Uji Buka Rincian",
      "Mahasiswa Uji Buka Rincian",
      ["9944300011"],
    );
    const id = await addTestPenalty(
      db,
      studentIds[0] ?? "",
      officer.id,
      "2026-10-12",
      { decisionNumber: "KEP-03/UJI" },
    );
    signedIn.db = db;
    return { officer, id };
  }

  it("gives an account that reads discipline records the Rincian of one penalty", async () => {
    await inTestDatabase(async (db) => {
      const { officer, id } = await addPenalty(db);
      signedIn.account = officer;

      expect(await openPenaltyAction(id)).toEqual(
        expect.objectContaining({
          id,
          description: "Terlambat mengikuti apel pagi tiga kali",
          decisionNumber: "KEP-03/UJI",
        }),
      );
      expect(await openPenaltyAction("bukan-kunci")).toBeNull();
    });
  });

  it("refuses an account without the tab before anything is read", async () => {
    await inTestDatabase(async (db) => {
      const { id } = await addPenalty(db);
      signedIn.account = await addNoteActor(db, "Konselor Uji Buka Rincian", [
        "counsellor",
      ]);

      await expect(openPenaltyAction(id)).rejects.toThrow();
      signedIn.account = null;
      await expect(openPenaltyAction(id)).rejects.toThrow();
    });
  });
});

describe("correctPenaltyAction", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A Ringan pertama penalty of 12 October 7462, recorded that day, with "today" on campus 20 October 7462. */
  async function addPenalty(db: Database) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("7462-10-20T03:00:00Z"));
    await addNotePeriods(db, 7462);
    const officer = await addNoteActor(db, "Pembina Uji Ubah Aksi", [
      "discipline_officer",
    ]);
    const { studentIds } = await addNoteStudents(
      db,
      "Prodi Uji Ubah Aksi",
      "Mahasiswa Uji Ubah Aksi",
      ["9944300021"],
    );
    const studentId = studentIds[0] ?? "";
    const id = await addTestPenalty(db, studentId, officer.id, "7462-10-12");
    signedIn.db = db;
    return { officer, studentId, id };
  }

  function formOf(fields: Record<string, string>): FormData {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) {
      form.append(name, value);
    }
    return form;
  }

  const START = { error: null, done: null, current: null };

  it("keeps what the form of Ubah sends, as the signed-in account", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await addPenalty(db);
      signedIn.account = officer;

      const answer = await correctPenaltyAction(
        START,
        formOf({
          id,
          version: "1",
          studentId,
          category: "light",
          level: "1",
          day: "7462-10-12",
          description: "Uraian yang dibetulkan",
          decisionNumber: "KEP-09/UJI",
          socialWorkForms: "grounds",
          socialWorkOther: "",
          socialWorkPlace: "campus",
          socialWorkStart: "7462-10-12",
        }),
      );

      expect(answer).toEqual({
        error: null,
        done: PENALTY_CORRECTED,
        current: null,
      });
      expect(await penaltyAt(db, id)).toEqual(
        expect.objectContaining({
          description: "Uraian yang dibetulkan",
          decisionNumber: "KEP-09/UJI",
          version: 2,
        }),
      );
      expect(await penaltyLinesOf(db, id)).toContainEqual(
        expect.objectContaining({ changedBy: officer.id, action: "corrected" }),
      );
    });
  });

  it("gives back the penalty as it is now when the version sent is not its own", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await addPenalty(db);
      signedIn.account = officer;

      const answer = await correctPenaltyAction(
        START,
        formOf({ id, version: "bukan-angka", studentId }),
      );

      expect(answer.error).toBe(PENALTY_OUTDATED.error);
      expect(answer.current).toEqual(
        expect.objectContaining({ id, version: 1 }),
      );
      expect(await penaltyLinesOf(db, id)).toHaveLength(1);
    });
  });

  it("refuses a reading role before anything is read, both to open and to save", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await addPenalty(db);
      signedIn.account = officer;
      expect(await openPenaltyCorrectionAction(id)).toEqual(
        expect.objectContaining({
          id,
          studentId,
          recordedOn: "7462-10-12",
          version: 1,
        }),
      );
      signedIn.account = await addNoteActor(db, "Direktur Uji Ubah Aksi", [
        "director",
      ]);

      await expect(openPenaltyCorrectionAction(id)).rejects.toThrow();
      await expect(
        correctPenaltyAction(START, formOf({ id, version: "1", studentId })),
      ).rejects.toThrow();
      expect(await penaltyLinesOf(db, id)).toHaveLength(1);
    });
  });
});
