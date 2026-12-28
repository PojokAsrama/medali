import { describe, expect, it } from "vitest";
import { dormOf, isDormStage, type ResidentFacts } from "./resident-rule";

const WOMAN: ResidentFacts = {
  status: "active",
  entryPath: "regular",
  sex: "female",
  isInternational: false,
  isSeedling: false,
};
const MAN: ResidentFacts = { ...WOMAN, sex: "male" };

describe("isDormStage", () => {
  it("counts Penanaman as the Tahapan that lives in the dorm", () => {
    expect(isDormStage(1)).toBe(true);
  });

  it.each([2, 3, 4])("does not count Tahapan %i", (stage) => {
    expect(isDormStage(stage)).toBe(false);
  });

  it("counts none while no academic period runs", () => {
    expect(isDormStage(null)).toBe(false);
  });
});

describe("dormOf", () => {
  it("puts a Reguler woman of Penanaman in Cipta Bakti", () => {
    expect(dormOf(WOMAN, 1, null, null)).toBe("cipta_bakti");
  });

  it("puts a Reguler man of Penanaman in Dana Rakca", () => {
    expect(dormOf(MAN, 1, null, null)).toBe("dana_rakca");
  });

  it("gives no dorm to a Reguler student from Penumbuhan on", () => {
    expect(dormOf(WOMAN, 2, null, null)).toBeNull();
    expect(dormOf(MAN, 4, null, null)).toBeNull();
  });

  it("gives no dorm to an Alih program student of Penanaman", () => {
    expect(
      dormOf({ ...WOMAN, entryPath: "transfer" }, 1, null, null),
    ).toBeNull();
    expect(dormOf({ ...MAN, entryPath: "transfer" }, 1, null, null)).toBeNull();
  });

  it.each([1])(
    "puts Internasional and Pembibitan students of Tahapan %i in Dana Rakca or Cipta Bakti",
    (stage) => {
      for (const category of [
        { isInternational: true },
        { isSeedling: true },
      ]) {
        expect(dormOf({ ...MAN, ...category }, stage, null, null)).toBe(
          "dana_rakca",
        );
        expect(dormOf({ ...WOMAN, ...category }, stage, null, null)).toBe(
          "cipta_bakti",
        );
      }
    },
  );

  it.each([2, 3, 4])(
    "puts Internasional students of Tahapan %i in Wismantara",
    (stage) => {
      const international = { isInternational: true };
      expect(dormOf({ ...MAN, ...international }, stage, null, null)).toBe(
        "wismantara_putra",
      );
      expect(dormOf({ ...WOMAN, ...international }, stage, null, null)).toBe(
        "wismantara_putri",
      );
    },
  );

  it.each([2, 3, 4])(
    "puts Pembibitan students of Tahapan %i in Wismantara",
    (stage) => {
      const seedling = { isSeedling: true };
      expect(dormOf({ ...MAN, ...seedling }, stage, null, null)).toBe(
        "wismantara_putra",
      );
      expect(dormOf({ ...WOMAN, ...seedling }, stage, null, null)).toBe(
        "wismantara_putri",
      );
    },
  );

  it.each([1, 2])(
    "puts an Internasional student on the Alih program jalur of Tahapan %i in Wismantara",
    (stage) => {
      const student: ResidentFacts = {
        ...MAN,
        entryPath: "transfer",
        isInternational: true,
      };
      expect(dormOf(student, stage, null, null)).toBe("wismantara_putra");
      expect(dormOf({ ...student, sex: "female" }, stage, null, null)).toBe(
        "wismantara_putri",
      );
    },
  );

  it.each(["on_leave", "inactive"] as const)(
    "gives no dorm to a student whose status is %s",
    (status) => {
      expect(dormOf({ ...WOMAN, status }, 1, null, null)).toBeNull();
      expect(
        dormOf({ ...MAN, status, isInternational: true }, 1, null, null),
      ).toBeNull();
      expect(
        dormOf({ ...WOMAN, status, isSeedling: true }, 1, null, null),
      ).toBeNull();
    },
  );

  it("puts an active kakak pendamping in the dorm they serve", () => {
    expect(
      dormOf({ ...WOMAN, entryPath: "transfer" }, 2, "cipta_bakti", null),
    ).toBe("cipta_bakti");
    expect(dormOf(MAN, 3, "dana_rakca", null)).toBe("dana_rakca");
  });

  it("puts a resident of Wismantara who is kakak pendamping in the dorm they serve only", () => {
    expect(
      dormOf({ ...WOMAN, isInternational: true }, 2, "cipta_bakti", null),
    ).toBe("cipta_bakti");
    expect(dormOf({ ...MAN, isSeedling: true }, 1, "dana_rakca", null)).toBe(
      "dana_rakca",
    );
  });

  it.each(["on_leave", "inactive"] as const)(
    "gives no dorm to a kakak pendamping whose status is %s",
    (status) => {
      expect(dormOf({ ...WOMAN, status }, 2, "cipta_bakti", null)).toBeNull();
    },
  );

  it("puts a student made a resident by hand in the dorm chosen", () => {
    expect(dormOf(WOMAN, 3, null, { dorm: "cipta_bakti" })).toBe("cipta_bakti");
    expect(
      dormOf({ ...MAN, entryPath: "transfer" }, 1, null, {
        dorm: "wismantara_putra",
      }),
    ).toBe("wismantara_putra");
  });

  it("puts a student made Non asrama by hand in no dorm", () => {
    expect(dormOf(WOMAN, 1, null, { dorm: null })).toBeNull();
    expect(
      dormOf({ ...MAN, isInternational: true }, 2, null, { dorm: null }),
    ).toBeNull();
    expect(
      dormOf({ ...WOMAN, isSeedling: true }, 1, null, { dorm: null }),
    ).toBeNull();
  });

  it("puts an Internasional or Pembibitan student of Penanaman where a choice made by hand puts them", () => {
    expect(
      dormOf({ ...MAN, isInternational: true }, 1, null, {
        dorm: "wismantara_putra",
      }),
    ).toBe("wismantara_putra");
    expect(
      dormOf({ ...WOMAN, isSeedling: true }, 1, null, { dorm: null }),
    ).toBeNull();
  });

  it("keeps a choice made by hand in Penumbuhan", () => {
    expect(dormOf(WOMAN, 2, null, { dorm: "cipta_bakti" })).toBe("cipta_bakti");
    expect(dormOf(WOMAN, 2, null, null)).toBeNull();
  });

  it("puts an active kakak pendamping in the dorm they serve before a choice made by hand", () => {
    expect(dormOf(WOMAN, 2, "cipta_bakti", { dorm: null })).toBe("cipta_bakti");
    expect(dormOf(WOMAN, 2, "cipta_bakti", { dorm: "wismantara_putri" })).toBe(
      "cipta_bakti",
    );
  });

  it.each(["on_leave", "inactive"] as const)(
    "gives no dorm to a student made a resident by hand whose status is %s",
    (status) => {
      expect(
        dormOf({ ...WOMAN, status }, 1, null, { dorm: "cipta_bakti" }),
      ).toBeNull();
    },
  );
});
