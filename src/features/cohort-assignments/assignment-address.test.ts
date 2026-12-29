import { describe, expect, it } from "vitest";
import {
  readAskedGroup,
  readAskedRound,
  readAskedStage,
  stageAddress,
} from "./assignment-address";

const GROUP = "11111111-1111-4111-8111-111111111111";

describe("readAskedGroup", () => {
  it("reads the group whose members the address asks to show", () => {
    expect(readAskedGroup({ kelompok: GROUP })).toBe(GROUP);
  });

  it("counts what has not the shape of a row id as not asked", () => {
    expect(readAskedGroup({})).toBeNull();
    expect(readAskedGroup({ kelompok: "1 or 1=1" })).toBeNull();
  });
});

describe("stageAddress with a group", () => {
  it("names the group, and is read back as the same Tahapan and group", () => {
    const address = stageAddress(2, GROUP);
    const params = new URL(address, "http://uji").searchParams;

    expect(address).toBe(`/pengasuh/tetap?tahap=2&kelompok=${GROUP}`);
    expect(readAskedStage({ tahap: params.getAll("tahap") })).toBe(2);
    expect(readAskedGroup({ kelompok: params.getAll("kelompok") })).toBe(GROUP);
  });
});

describe("readAskedStage", () => {
  it("reads the Tahapan the address asks for", () => {
    expect(readAskedStage({ tahap: "4" })).toBe(4);
    expect(readAskedStage({ tahap: ["3", "1"] })).toBe(3);
  });

  it("counts what is no Tahapan as not asked, an old angkatan address too", () => {
    expect(readAskedStage({})).toBeNull();
    expect(readAskedStage({ tahap: "5" })).toBeNull();
    expect(readAskedStage({ tahap: "1 or 1=1" })).toBeNull();
    expect(readAskedStage({ angkatan: "2026" })).toBeNull();
  });
});

describe("stageAddress", () => {
  it("names the Tahapan in the address of the tab", () => {
    expect(stageAddress(1)).toBe("/pengasuh/tetap?tahap=1");
  });
});

describe("readAskedRound", () => {
  it("reads the regrouping the address of one names, with its Tahapan", () => {
    const address = stageAddress(1, null, 2);

    expect(address).toBe("/pengasuh/tetap?tahap=1&rombak=2");
    expect(readAskedRound({ rombak: "2" })).toBe(2);
  });

  it("counts the penetapan, and what is no round, as not asked", () => {
    expect(readAskedRound({})).toBeNull();
    expect(readAskedRound({ rombak: "0" })).toBeNull();
    expect(readAskedRound({ rombak: "satu" })).toBeNull();
  });
});
