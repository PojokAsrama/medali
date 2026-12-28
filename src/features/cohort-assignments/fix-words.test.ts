import { describe, expect, it } from "vitest";
import {
  cancelQuestion,
  cancelRegroupingQuestion,
  fixedWords,
  fixQuestion,
  fixRegroupingQuestion,
} from "./fix-words";

describe("fixQuestion", () => {
  it("names the groups, the students and the day the groups start", () => {
    const size = { stage: 1, groups: 3, students: 1200 };

    expect(fixQuestion(size, "2026-09-01")).toBe(
      "Tetapkan 3 kelompok pengasuhan tahap Penanaman? Seluruh 1.200 mahasiswa masuk ke kelompok dan pengasuhnya mulai 1 Sep 2026.",
    );
  });
});

describe("cancelQuestion", () => {
  it("names the Tahapan and says its students go back to having no group", () => {
    const question = cancelQuestion(2);

    expect(question).toContain("Batalkan penetapan tahap Penumbuhan?");
    expect(question).toContain("kembali belum punya kelompok pengasuhan");
    expect(question).not.toContain("perombakan");
  });

  it("says that the draft of a regrouping of its groups is emptied", () => {
    expect(cancelQuestion(2, true)).toContain(
      "Draf perombakan kelompok-kelompok ini ikut dikosongkan dan harus dibentuk lagi.",
    );
  });
});

describe("fixedWords", () => {
  it("says the decree number, the day the groups started and who fixed them", () => {
    const fixed = {
      decreeNumber: "KEP-12/UJI/2026",
      effectiveOn: "2026-09-01",
      savedBy: "Kepala Uji",
    };

    expect(fixedWords(fixed)).toBe(
      "KEP-12/UJI/2026 · berlaku 1 Sep 2026 · ditetapkan Kepala Uji",
    );
  });
});

describe("the questions of a regrouping", () => {
  it("say how many students move and that it is today", () => {
    const size = { stage: 1, groups: 3, students: 1200 };

    expect(fixRegroupingQuestion(size, 2)).toContain(
      "Tetapkan Perombakan ke-2 tahap Penanaman? 1.200 mahasiswa pindah ke 3 kelompok baru dan pengasuhnya hari ini juga.",
    );
  });

  it("say that the students go back to their old group", () => {
    const question = cancelRegroupingQuestion({ stage: 1, round: 2 });

    expect(question).toContain("Batalkan Perombakan ke-2 tahap Penanaman?");
    expect(question).toContain("kembali ke kelompok dan pengasuh lamanya");
  });
});
