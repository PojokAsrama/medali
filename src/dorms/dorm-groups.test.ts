import { describe, expect, it } from "vitest";
import { DORM_GROUP_IDS, dormGroupName, dormsOfGroup } from "./dorm-groups";

describe("the dorm groups", () => {
  it("joins Wismantara Putra and Putri into Asrama Wismantara, and keeps Dana Rakca and Cipta Bakti apart", () => {
    expect(DORM_GROUP_IDS.map(dormGroupName)).toEqual([
      "Asrama Wismantara",
      "Asrama Dana Rakca",
      "Asrama Cipta Bakti",
    ]);
    expect(dormsOfGroup("wismantara")).toEqual([
      "wismantara_putra",
      "wismantara_putri",
    ]);
    expect(dormsOfGroup("dana_rakca")).toEqual(["dana_rakca"]);
    expect(dormsOfGroup("cipta_bakti")).toEqual(["cipta_bakti"]);
  });
});
