import { describe, expect, it } from "vitest";
import { ZONE_WORDS, zoneOf } from "./point-zones";

describe("zoneOf", () => {
  it.each([
    [0, "Putih"],
    [29, "Putih"],
    [30, "Hijau"],
    [39, "Hijau"],
    [40, "Kuning"],
    [49, "Kuning"],
    [50, "Oranye"],
    [69, "Oranye"],
    [70, "Coklat"],
    [89, "Coklat"],
    [90, "Merah"],
    [99, "Merah"],
    [100, "Hitam"],
    [450, "Hitam"],
  ])("puts %i points in %s", (points, words) => {
    expect(ZONE_WORDS[zoneOf(points)]).toBe(words);
  });
});
