import { describe, expect, it, vi } from "vitest";
import { GroupScreen, groupLede, smallGroupNote } from "./group-screen";

vi.mock("@/db/database", () => ({ database: () => ({}) }));
vi.mock("@/academic-periods/stored-periods", () => ({
  readRunningPeriod: async () => null,
}));
vi.mock("./group-page", () => ({
  readGroupPage: async () => ({ kind: "not_found" }),
}));
vi.mock("next/navigation", () => ({
  forbidden: () => {
    throw new Error("forbidden");
  },
  notFound: () => {
    throw new Error("not found");
  },
}));

describe("the page of a group the address names that is not found", () => {
  it("shows what the page gives for it, and the page still opens", async () => {
    const instead = <p>Kelompok tidak ditemukan</p>;

    const shown = await GroupScreen({
      limit: { kind: "all" },
      evaluationLimit: null,
      evaluateAddress: null,
      replaceAddress: null,
      groupId: "bukan-id",
      memberPage: 1,
      detailVisible: null,
      memberAddressOf: null,
      mentorAddressOf: () => null,
      whenNotFound: instead,
    });

    expect(shown).toBe(instead);
  });
});

describe("the line under the title of a group's page", () => {
  it("names the program studi and the Tahapan of the group", () => {
    const lede = groupLede({
      studyProgram: "D3 Pajak",
      stage: 2,
      entryPath: "transfer",
      startsOn: "2026-09-01",
      memberCounts: { listed: 29, counted: 28, classes: 3 },
    });

    expect(lede).toContain(
      "Kelompok pengasuhan D3 Pajak tahap penumbuhan jalur alih program, dibentuk pada ",
    );
    expect(lede).not.toContain("masuk");
    expect(lede).not.toContain("angkatan");
  });
});

describe("the note on a small group", () => {
  it("says why without naming an angkatan", () => {
    expect(smallGroupNote(20)).toBe(
      "Anggota aktif kelompok ini kurang dari 20 karena sebagian anggotanya sudah lulus, tidak aktif, atau pindah tahap, atau jumlah penerimaan prodi kecil.",
    );
  });
});
