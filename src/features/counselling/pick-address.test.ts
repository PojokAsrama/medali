import { describe, expect, it } from "vitest";
import { readPickParam, studentPickAddress } from "./pick-address";

const ID = "00000000-0000-4000-8000-000000000001";

describe("the student picked on the tab Daftar Mahasiswa", () => {
  it("is named in the address of the tab, and read back", () => {
    const address = studentPickAddress(ID);

    expect(address).toBe(`/konseling/mahasiswa?pilih=${ID}`);
    const search = new URLSearchParams(address.split("?")[1]);
    expect(readPickParam({ pilih: search.get("pilih") ?? "" })).toBe(ID);
  });

  it("is none when the address names nobody", () => {
    expect(readPickParam({})).toBeNull();
    expect(readPickParam({ pilih: "" })).toBeNull();
  });
});
