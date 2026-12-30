import { beforeEach, describe, expect, it, vi } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import { dormCleaningDays } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { DORM_IDS } from "@/dorms/dorms";
import { makeDailyCleaningDuties } from "@/features/dorm/daily-cleaning";
import {
  addTestGroupToReplace,
  addTestReplacement,
  testMentorLinesOf,
  testReplacementsOf,
} from "@/mentoring/test-replacements";
import { currentStage } from "@/settings";
import { currentAccount } from "./current-account";
import { sessionCookieName } from "./session-token";
import { startSession } from "./sessions";
import { addTestAccount } from "./test-records";

/** Stands in for the browser's cookies and for the app's database. */
const request = vi.hoisted(() => ({
  sent: new Map<string, string>(),
  db: null as Database | null,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name: string) {
      const value = request.sent.get(name);
      return value === undefined ? undefined : { name, value };
    },
  }),
}));

vi.mock("@/db/database", () => ({
  database() {
    if (!request.db) throw new Error("The check gave no database.");
    return request.db;
  },
}));

vi.mock("@/features/dorm/daily-cleaning", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("@/features/dorm/daily-cleaning")>();
  return {
    makeDailyCleaningDuties: vi.fn(real.makeDailyCleaningDuties),
  };
});

const inTestDatabase = withTestDatabase();
const COOKIE = sessionCookieName(currentStage());
/** A start date that has come on whatever day the check runs. */
const STARTED_ON = "2026-10-01";

beforeEach(() => {
  request.sent.clear();
  request.db = null;
});

describe("currentAccount", () => {
  it("makes the cleaning duties of today in every dorm before it answers", async () => {
    await inTestDatabase(async (db) => {
      request.db = db;
      const accountId = await addTestAccount(db, {
        email: "sari@kampus.example",
      });
      request.sent.set(COOKIE, await startSession(db, accountId, new Date()));

      await currentAccount();

      const made = await db
        .select({ dorm: dormCleaningDays.dorm, day: dormCleaningDays.day })
        .from(dormCleaningDays);
      expect(made.map((each) => each.dorm).sort()).toEqual(
        [...DORM_IDS].sort(),
      );
      expect(new Set(made.map((each) => each.day))).toEqual(
        new Set([campusDay()]),
      );
    });
  });

  it("still lets the person in when the cleaning duties cannot be made, and says so in the log", async () => {
    await inTestDatabase(async (db) => {
      request.db = db;
      const accountId = await addTestAccount(db, {
        email: "sari@kampus.example",
      });
      request.sent.set(COOKIE, await startSession(db, accountId, new Date()));
      vi.mocked(makeDailyCleaningDuties).mockRejectedValueOnce(
        new Error("no duties"),
      );
      const log = vi.spyOn(console, "error").mockImplementation(() => {});

      expect((await currentAccount())?.id).toBe(accountId);
      expect(log).toHaveBeenCalledOnce();
      log.mockRestore();
    });
  });

  it("gives a group its new mentor before it answers, once the start date of a Terjadwal replacement has come", async () => {
    await inTestDatabase(async (db) => {
      request.db = db;
      const made = await addTestGroupToReplace(db, "UJIMASUKGANTI");
      await addTestReplacement(db, { ...made, startsOn: STARTED_ON });
      const accountId = await addTestAccount(db, {
        email: "budi@kampus.example",
      });
      request.sent.set(COOKIE, await startSession(db, accountId, new Date()));

      const account = await currentAccount();

      expect(account?.id).toBe(accountId);
      const [replacement] = await testReplacementsOf(db, made.groupId);
      expect(replacement?.carriedOutAt).toBeInstanceOf(Date);
      const lines = await testMentorLinesOf(db, made.groupId);
      expect(lines.map((line) => [line.mentorId, line.endsOn])).toEqual([
        [made.oldMentorId, STARTED_ON],
        [made.newMentorId, null],
      ]);
    });
  });
});
