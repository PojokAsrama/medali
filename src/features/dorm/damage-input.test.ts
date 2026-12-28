import { describe, expect, it } from "vitest";
import { type DamageFields, nameKey, parseDamage } from "./damage-input";

const FIELDS: DamageFields = {
  floor: "2",
  placeKind: "room",
  room: "201",
  area: "",
  asset: "AC",
  otherAsset: "",
  level: "minor",
  note: "",
  receiver: "",
};

const RECEIVER = "11111111-1111-4111-8111-111111111111";

describe("nameKey", () => {
  it("takes names that differ only in case and spaces as one", () => {
    expect(nameKey("  Kipas   Angin ")).toBe(nameKey("kipas angin"));
  });
});

describe("parseDamage", () => {
  it("takes a damage in a room", () => {
    expect(parseDamage(FIELDS)).toEqual({
      ok: true,
      value: {
        floor: 2,
        placeKind: "room",
        placeName: "201",
        asset: "AC",
        level: "minor",
        note: "",
        receiverId: null,
      },
    });
  });

  it("takes an outside area without a floor", () => {
    const parsed = parseDamage({
      ...FIELDS,
      floor: "outside",
      placeKind: "",
      area: "Parkiran",
      receiver: RECEIVER,
    });
    expect(parsed).toMatchObject({
      ok: true,
      value: { floor: null, placeName: "Parkiran", receiverId: RECEIVER },
    });
  });

  it("takes the typed name of another asset and of a shared area", () => {
    const parsed = parseDamage({
      ...FIELDS,
      placeKind: "shared",
      area: " Ruang   jemur ",
      asset: "Lainnya",
      otherAsset: " Kipas  angin ",
    });
    expect(parsed).toMatchObject({
      ok: true,
      value: { placeName: "Ruang jemur", asset: "Kipas angin" },
    });
  });

  it.each([
    { floor: "" },
    { floor: "9" },
    { placeKind: "outside" },
    { room: "" },
    { asset: "Televisi" },
    { asset: "Lainnya" },
    { level: "" },
    { note: "a".repeat(301) },
    { floor: "outside", area: "Kantin", receiver: RECEIVER },
    { floor: "outside", area: "Parkiran" },
    { placeKind: "shared", area: "a" },
  ])("refuses %o", (wrong) => {
    expect(parseDamage({ ...FIELDS, ...wrong }).ok).toBe(false);
  });
});
