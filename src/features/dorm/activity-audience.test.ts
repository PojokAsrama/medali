import { describe, expect, it } from "vitest";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { dormOf, type ResidentFacts } from "@/dorms/resident-rule";
import {
  audiencesCovering,
  countParticipants,
  covers,
  dormsOf,
  type ResidentGroup,
  reachesAny,
  residentsByDormOf,
  takesPart,
} from "./activity-audience";
import type { Reach } from "./activity-ids";

function resident(more: Partial<ResidentFacts>): ResidentFacts {
  return {
    status: "active",
    entryPath: "regular",
    sex: "female",
    isInternational: false,
    isSeedling: false,
    ...more,
  };
}

function dormIn(facts: Partial<ResidentFacts>): DormId {
  const dorm = dormOf(resident(facts), 1, null, null);
  if (dorm === null) throw new Error("The student lives in no dorm.");
  return dorm;
}

describe("dormsOf", () => {
  it("covers the four dorms for Semua penghuni", () => {
    expect(dormsOf("all")).toEqual(DORM_IDS);
  });

  it("covers one dorm for that dorm", () => {
    expect(dormsOf("dana_rakca")).toEqual(["dana_rakca"]);
  });

  it("covers Dana Rakca and Cipta Bakti for the two of them", () => {
    expect(dormsOf("dana_rakca_and_cipta_bakti")).toEqual([
      "dana_rakca",
      "cipta_bakti",
    ]);
  });

  it("puts each dorm with the men or with the women, never both", () => {
    for (const dorm of DORM_IDS) {
      expect(covers("men", dorm)).not.toBe(covers("women", dorm));
    }
  });
});

describe("covers", () => {
  it.each([
    [{ sex: "male" as const }, "men"],
    [{ sex: "male" as const, isInternational: true }, "men"],
    [{ sex: "female" as const }, "women"],
    [{ sex: "female" as const, isSeedling: true }, "women"],
  ] as const)(
    "puts the dorm a resident %j lives in with Penghuni %s",
    (facts, audience) => {
      const other = audience === "men" ? "women" : "men";

      expect(covers(audience, dormIn(facts))).toBe(true);
      expect(covers(other, dormIn(facts))).toBe(false);
    },
  );

  it("leaves the residents of another dorm out of an activity of one dorm", () => {
    expect(covers("dana_rakca", "dana_rakca")).toBe(true);
    expect(covers("dana_rakca", "wismantara_putri")).toBe(false);
    expect(covers("dana_rakca", "cipta_bakti")).toBe(false);
  });
});

describe("audiencesCovering", () => {
  it("gives a resident of Dana Rakca the activities of all, of the men, of their dorm and of the two dorms", () => {
    expect(audiencesCovering("dana_rakca")).toEqual([
      "all",
      "men",
      "dana_rakca",
      "dana_rakca_and_cipta_bakti",
    ]);
  });

  it("gives a resident of Wismantara Putri the activities of all, of the women and of their dorm", () => {
    expect(audiencesCovering("wismantara_putri")).toEqual([
      "all",
      "women",
      "wismantara_putri",
    ]);
  });
});

/** Every resident, of every religion and study program. */
const EVERY: Reach = {
  audience: "all",
  religions: [],
  studyProgramIds: [],
  byFloorCommanders: false,
};

const GROUPS: ResidentGroup[] = [
  {
    dorm: "wismantara_putra",
    religion: "islam",
    studyProgramId: 1,
    residents: 3,
  },
  {
    dorm: "wismantara_putri",
    religion: "hindu",
    studyProgramId: 2,
    residents: 5,
  },
  { dorm: "dana_rakca", religion: "islam", studyProgramId: 1, residents: 30 },
  { dorm: "dana_rakca", religion: null, studyProgramId: 2, residents: 10 },
  { dorm: "cipta_bakti", religion: "islam", studyProgramId: 2, residents: 12 },
  {
    dorm: "cipta_bakti",
    religion: "catholic",
    studyProgramId: 1,
    residents: 8,
  },
];

describe("takesPart", () => {
  const resident = {
    dorm: "dana_rakca",
    religion: "islam",
    studyProgramId: 4,
  } as const;

  it("takes a resident of a dorm the Peserta covers into an activity of every religion and study program", () => {
    expect(takesPart(EVERY, resident)).toBe(true);
    expect(takesPart({ ...EVERY, audience: "women" }, resident)).toBe(false);
  });

  it("takes them in only when Agama peserta and Prodi peserta hold theirs", () => {
    const islam = { ...EVERY, religions: ["islam", "hindu"] } as const;
    const program = { ...EVERY, studyProgramIds: [3, 4] };

    expect(takesPart(islam, resident)).toBe(true);
    expect(takesPart({ ...EVERY, religions: ["hindu"] }, resident)).toBe(false);
    expect(takesPart(program, resident)).toBe(true);
    expect(takesPart({ ...EVERY, studyProgramIds: [3] }, resident)).toBe(false);
    expect(takesPart({ ...islam, studyProgramIds: [3] }, resident)).toBe(false);
  });

  it("takes a resident whose religion is not recorded only into an activity of Semua agama", () => {
    const unknown = { ...resident, religion: null };

    expect(takesPart(EVERY, unknown)).toBe(true);
    expect(takesPart({ ...EVERY, religions: ["islam"] }, unknown)).toBe(false);
  });

  it("takes only residents of Dana Rakca and Cipta Bakti into an activity the floor commanders fill, whatever its Peserta says", () => {
    const byCommanders = {
      ...EVERY,
      audience: "men",
      byFloorCommanders: true,
    } as const;

    expect(takesPart(byCommanders, { ...resident, dorm: "cipta_bakti" })).toBe(
      true,
    );
    expect(
      takesPart(byCommanders, { ...resident, dorm: "wismantara_putra" }),
    ).toBe(false);
  });
});

describe("countParticipants", () => {
  it.each<[string, Partial<Reach>, number]>([
    ["every resident", {}, 68],
    ["the men", { audience: "men" }, 43],
    ["the women", { audience: "women" }, 25],
    ["Dana Rakca", { audience: "dana_rakca" }, 40],
    ["the two dorms", { audience: "dana_rakca_and_cipta_bakti" }, 60],
    ["the Muslim residents", { religions: ["islam"] }, 45],
    ["one study program", { studyProgramIds: [2] }, 27],
    [
      "the Muslim residents of the floor commanders' dorms",
      { religions: ["islam"], byFloorCommanders: true },
      42,
    ],
  ])("counts %s", (_who, reach, total) => {
    expect(countParticipants(GROUPS, { ...EVERY, ...reach })).toBe(total);
  });
});

describe("residentsByDormOf", () => {
  it("adds up the residents of each dorm", () => {
    expect(residentsByDormOf(GROUPS)).toEqual({
      wismantara_putra: 3,
      wismantara_putri: 5,
      dana_rakca: 40,
      cipta_bakti: 20,
    });
  });
});

describe("reachesAny", () => {
  it("tells an activity by its Peserta, or by Dana Rakca and Cipta Bakti when the floor commanders fill it", () => {
    const wismantara: DormId[] = ["wismantara_putra", "wismantara_putri"];
    const all = { audience: "all", byFloorCommanders: false } as const;
    const byCommanders = { audience: "all", byFloorCommanders: true } as const;
    const putraByCommanders = {
      audience: "wismantara_putra",
      byFloorCommanders: true,
    } as const;

    expect(reachesAny(all, wismantara)).toBe(true);
    expect(reachesAny(byCommanders, wismantara)).toBe(false);
    expect(reachesAny(putraByCommanders, ["dana_rakca"])).toBe(true);
    expect(reachesAny(putraByCommanders, ["wismantara_putra"])).toBe(false);
  });
});
