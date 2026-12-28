import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { saveDutyAction } from "./duty-actions";
import type { DutyOutcome } from "./save-duty";

const answered = vi.hoisted(() => ({
  account: null as AccountForAccess | null,
  saved: null as DutyOutcome | null,
  saves: 0,
  drawnAgain: [] as string[],
}));

const SENT = { accountId: "id", days: [1], seen: null };

vi.mock("next/cache", () => ({
  revalidatePath: (address: string) => answered.drawnAgain.push(address),
}));
vi.mock("next/navigation", () => ({
  forbidden: () => {
    throw new Error("Akses ditolak");
  },
}));
vi.mock("@/auth/current-account", () => ({
  currentAccount: async () => answered.account,
}));
vi.mock("@/db/database", () => ({ database: () => null }));
vi.mock("./save-duty", () => ({
  saveDuty: async () => {
    answered.saves += 1;
    return answered.saved;
  },
}));

function accountWith(roles: AccountForAccess["roles"]): AccountForAccess {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    roles,
    studyProgramId: null,
    studentId: null,
  };
}

beforeEach(() => {
  answered.drawnAgain = [];
  answered.saves = 0;
});

describe("saveDutyAction", () => {
  it("draws the tab Pengaturan again after a save, kept or refused", async () => {
    answered.account = accountWith(["head_of_unit"]);
    for (const outcome of [
      { kind: "kept", done: "Disimpan." },
      { kind: "refused", error: "Ditolak." },
    ] as DutyOutcome[]) {
      answered.saved = outcome;
      expect(await saveDutyAction(SENT)).toEqual(outcome);
    }
    expect(answered.drawnAgain).toEqual([
      "/konseling/pengaturan",
      "/konseling/pengaturan",
    ]);
  });

  it("refuses Konselor, Mahasiswa and anyone not signed in before saving anything", async () => {
    for (const account of [
      accountWith(["counsellor"]),
      accountWith(["student"]),
      null,
    ]) {
      answered.account = account;
      await expect(saveDutyAction(SENT)).rejects.toThrow("Akses ditolak");
    }
    expect(answered.saves).toBe(0);
    expect(answered.drawnAgain).toEqual([]);
  });
});
