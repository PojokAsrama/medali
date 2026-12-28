import { describe, expect, it } from "vitest";
import {
  evaluationRecapAddress,
  readRecapCounsellor,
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

describe("the Konselor in the address of Rekap Evaluasi Konseling", () => {
  const COUNSELLOR = "00000000-0000-4000-8000-000000000302";

  it("names the Konselor picked after the semester, and reads it back", () => {
    const address = evaluationRecapAddress(ID, COUNSELLOR);

    expect(address).toBe(
      `/konseling/evaluasi?evaluasi=${ID}&konselor=${COUNSELLOR}`,
    );
    const search = new URLSearchParams(address.split("?")[1]);
    expect(
      readRecapCounsellor({ konselor: search.get("konselor") ?? "" }),
    ).toBe(COUNSELLOR);
  });

  it("asks for all Konselor when it names none", () => {
    expect(evaluationRecapAddress(ID, null)).toBe(
      `/konseling/evaluasi?evaluasi=${ID}`,
    );
    expect(readRecapCounsellor({})).toBeNull();
    expect(readRecapCounsellor({ konselor: "" })).toBeNull();
  });
});
