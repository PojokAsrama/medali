import { describe, expect, it } from "vitest";
import { zoneOf, zoneWords } from "./point-zones";

describe("zoneOf", () => {
  it.each([
    [0, "Putih (Zona aman)"],
    [15, "Putih (Zona aman)"],
    [16, "Hijau (Teguran BAM)"],
    [30, "Hijau (Teguran BAM)"],
    [31, "Kuning (SP 1)"],
    [45, "Kuning (SP 1)"],
    [46, "Oranye (SP 2)"],
    [60, "Oranye (SP 2)"],
    [61, "Ungu (SP 3)"],
    [75, "Ungu (SP 3)"],
    [76, "Merah (Teguran UPK)"],
    [99, "Merah (Teguran UPK)"],
    [100, "Hitam (Teguran Komdis)"],
    [450, "Hitam (Teguran Komdis)"],
  ])("puts %i points in %s", (points, words) => {
    expect(zoneWords(zoneOf(points))).toBe(words);
  });
});
