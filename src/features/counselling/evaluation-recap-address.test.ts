import { describe, expect, it } from "vitest";
import {
  evaluationRecapAddress,
  readRecapPeriod,
} from "./evaluation-recap-address";

const ID = "00000000-0000-4000-8000-000000000301";

describe("the address of Rekap Evaluasi Konseling", () => {
  it("names the semester picked, and reads it back", () => {
    const address = evaluationRecapAddress(ID);

    expect(address).toBe(`/konseling/evaluasi?evaluasi=${ID}`);
    const search = new URLSearchParams(address.split("?")[1]);
    expect(readRecapPeriod({ evaluasi: search.get("evaluasi") ?? "" })).toBe(
      ID,
    );
  });

  it("asks for the running semester when it names none", () => {
    expect(readRecapPeriod({})).toBeNull();
    expect(readRecapPeriod({ evaluasi: "" })).toBeNull();
  });
});
