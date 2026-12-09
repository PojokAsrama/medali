import { describe, expect, it } from "vitest";
import { menteeLede, menteeMentalLine, NO_GROUP_HELD } from "./mentee-words";

const KP_26 = {
  id: "a",
  stage: 1,
  entryPath: "regular",
  number: 1,
  programCode: "D3PJK",
  name: null,
} as const;

describe("the line under Dashboard anak asuh", () => {
  it("names how many anak asuh, the groups and their Tahapan", () => {
    expect(menteeLede({ students: 12, groups: [KP_26] })).toBe(
      "Empat aspek penilaian 12 anak asuh Anda di KP T1-D3PJK-01, tahap penanaman.",
    );
  });

  it("names each group and each Tahapan once, for a Pengasuh of several", () => {
    const groups = [
      KP_26,
      { ...KP_26, id: "b", number: 2 },
      { ...KP_26, id: "c", stage: 2 },
    ];

    expect(menteeLede({ students: 30, groups })).toBe(
      "Empat aspek penilaian 30 anak asuh Anda di KP T1-D3PJK-01, KP T1-D3PJK-02, KP T2-D3PJK-01, tahap penanaman, penumbuhan.",
    );
  });

  it("tells a Pengasuh without a group when the data will show", () => {
    expect(NO_GROUP_HELD).toBe(
      "Anda belum memegang kelompok pengasuhan. Data akan tampil setelah Kepala Unit menugaskan kelompok kepada Anda.",
    );
  });
});

describe("the line of the card Kesehatan mental of Dashboard anak asuh", () => {
  it("says how many need counselling, and that only data the students agreed to is shown", () => {
    expect(menteeMentalLine({ matching: 3, needCounselling: 2 })).toBe(
      "2 perlu konseling. Hanya data yang disetujui mahasiswa.",
    );
  });
});
