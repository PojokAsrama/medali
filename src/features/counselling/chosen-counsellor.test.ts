// Sample NIMs of this file: 9986993000 to 9986993099.
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { accountRoles, accounts, counsellingSchedules } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { markScheduleDone, rescheduleSchedule } from "./change-schedule";
import { onlyChosenMay } from "./duty-words";
import { approveSchedule, proposeSchedule } from "./move-schedule";
import { readScheduleBoard } from "./schedule-board";
import { addTestPeople, type TestPeople } from "./test-consents";
import { addTestSchedule } from "./test-schedules";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on Senin 19 and Selasa 20 October 2026.
const REGISTERED_AT = new Date("2026-10-19T03:00:00Z");
const NOW = new Date("2026-10-20T03:00:00Z");
const VERSION = REGISTERED_AT.toISOString();

const PROPOSAL = {
  day: "2026-10-23",
  hour: "14:30",
  way: "online",
  message: "Pesan uji.",
};

interface Setting {
  people: TestPeople;
  chosen: AccountForAccess;
  other: AccountForAccess;
  id: string;
}

async function addKonselor(
  db: Database,
  name: string,
): Promise<AccountForAccess> {
  const [account] = await db
    .insert(accounts)
    .values({ name, title: "M.Psi." })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  await db
    .insert(accountRoles)
    .values({ accountId: account.id, role: "counsellor" });
  return {
    id: account.id,
    roles: ["counsellor"],
    studyProgramId: null,
    studentId: null,
  };
}

/** A Diajukan request for Rabu 21 October, for the Konselor picked or for anyone. */
async function setUp(db: Database, picked: boolean): Promise<Setting> {
  const people = await addTestPeople(db, "Prodi Uji Konselor Pilihan", [
    "9986993001",
  ]);
  const [student] = people.students;
  if (!student?.studentId) throw new Error("Student missing.");
  const chosen = await addKonselor(db, "Ayu Uji Pilihan");
  const other = await addKonselor(db, "Budi Uji Pilihan");
  const id = await addTestSchedule(db, {
    studentId: student.studentId,
    studentAccountId: student.id,
    day: "2026-10-21",
    at: REGISTERED_AT,
  });
  if (picked) {
    await db
      .update(counsellingSchedules)
      .set({ chosenCounsellorId: chosen.id })
      .where(eq(counsellingSchedules.id, id));
  }
  return { people, chosen, other, id };
}

function approve(db: Database, actor: AccountForAccess, id: string) {
  return approveSchedule(db, actor, id, VERSION, NOW);
}

function propose(db: Database, actor: AccountForAccess, id: string) {
  return proposeSchedule(db, actor, id, VERSION, PROPOSAL, NOW);
}

describe("a request for the Konselor picked", () => {
  it("refuses Setujui waktu ini and Usulkan waktu lain of another Konselor, naming who may, changing nothing", async () => {
    await inTestDatabase(async (db) => {
      const { other, id } = await setUp(db, true);
      const refusal = {
        kind: "refused",
        error: onlyChosenMay("Ayu Uji Pilihan, M.Psi."),
      };

      expect(await approve(db, other, id)).toEqual(refusal);
      expect(await propose(db, other, id)).toEqual(refusal);
      const [kept] = await db
        .select({ status: counsellingSchedules.status })
        .from(counsellingSchedules)
        .where(eq(counsellingSchedules.id, id));
      expect(kept?.status).toBe("submitted");
    });
  });

  it("lets the Konselor picked approve it", async () => {
    await inTestDatabase(async (db) => {
      const { chosen, id } = await setUp(db, true);

      expect((await approve(db, chosen, id)).kind).toBe("kept");
    });
  });

  it("lets the Konselor picked propose another time", async () => {
    await inTestDatabase(async (db) => {
      const { chosen, id } = await setUp(db, true);

      expect((await propose(db, chosen, id)).kind).toBe("kept");
    });
  });

  it("is free once the Konselor picked no longer holds the role", async () => {
    await inTestDatabase(async (db) => {
      const { chosen, other, id } = await setUp(db, true);
      await db
        .delete(accountRoles)
        .where(
          and(
            eq(accountRoles.accountId, chosen.id),
            eq(accountRoles.role, "counsellor"),
          ),
        );

      expect((await approve(db, other, id)).kind).toBe("kept");
    });
  });

  it("is free once the Konselor picked is removed", async () => {
    await inTestDatabase(async (db) => {
      const { chosen, other, id } = await setUp(db, true);
      await db
        .update(accounts)
        .set({ deletedAt: NOW })
        .where(eq(accounts.id, chosen.id));

      expect((await approve(db, other, id)).kind).toBe("kept");
    });
  });

  it("shows Untuk with the name on Jadwal konseling, for another Konselor and for the one picked", async () => {
    await inTestDatabase(async (db) => {
      const { chosen, other } = await setUp(db, true);
      const params = { filter: "needs_action", page: 1 } as const;

      const ofOther = await readScheduleBoard(db, other, params, NOW);
      const ofChosen = await readScheduleBoard(db, chosen, params, NOW);

      expect(ofOther?.cards[0]).toMatchObject({
        forName: "Ayu Uji Pilihan, M.Psi.",
        isForOther: true,
      });
      expect(ofChosen?.cards[0]).toMatchObject({
        forName: "Ayu Uji Pilihan, M.Psi.",
        isForOther: false,
      });
    });
  });
});

describe("a request for the Konselor picked, once a time is agreed", () => {
  it("may be moved and marked Selesai by another Konselor, as today", async () => {
    await inTestDatabase(async (db) => {
      const { chosen, other, id } = await setUp(db, true);
      const approved = await approve(db, chosen, id);
      if (approved.kind !== "kept") throw new Error("Not approved.");

      const moved = await rescheduleSchedule(
        db,
        other,
        id,
        approved.card.version,
        PROPOSAL,
        NOW,
      );
      if (moved.kind !== "kept") throw new Error("Not moved.");
      const done = await markScheduleDone(
        db,
        other,
        id,
        moved.card.version,
        new Date("2026-10-24T03:00:00Z"),
      );

      expect(done.kind).toBe("kept");
    });
  });
});

describe("a free request", () => {
  it("may be approved by any Konselor, and shows Untuk: Siapa saja", async () => {
    await inTestDatabase(async (db) => {
      const { other, id } = await setUp(db, false);
      const params = { filter: "needs_action", page: 1 } as const;

      expect(
        (await readScheduleBoard(db, other, params, NOW))?.cards[0],
      ).toMatchObject({
        forName: null,
        isForOther: false,
      });
      expect((await approve(db, other, id)).kind).toBe("kept");
    });
  });
});
