import { describe, expect, it } from "vitest";
import { posterPageAddress, readPosterPageParam } from "./poster-address";

describe("the page of the list of posters", () => {
  it("is read back from its own address", () => {
    expect(posterPageAddress(3)).toBe("/pengumuman?halaman=3");
    expect(readPosterPageParam({ halaman: "3" })).toBe(3);
  });

  it.each([undefined, "", "0", "-1", "dua", "1e9"])(
    "is the first for %s",
    (halaman) => {
      expect(readPosterPageParam({ halaman })).toBe(1);
    },
  );
});
