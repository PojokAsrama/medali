import { describe, expect, it } from "vitest";
import {
  GROUP_NAME_MAX,
  NAME_MISSING,
  NAME_TAKEN,
  NAME_TOO_LONG,
  nameProblem,
} from "./group-name";

const TAKEN = ["KP T1-D3PJK-01", "Kelompok Garuda"];

describe("nameProblem", () => {
  it("finds nothing wrong with a new name of up to 40 characters", () => {
    expect(nameProblem("Kelompok Elang", TAKEN)).toBeNull();
    expect(nameProblem("x".repeat(GROUP_NAME_MAX), TAKEN)).toBeNull();
  });

  it("asks for a name when it is empty or only blanks", () => {
    expect(nameProblem("", TAKEN)).toBe(NAME_MISSING);
    expect(nameProblem("   ", TAKEN)).toBe(NAME_MISSING);
  });

  it("refuses a name longer than 40 characters", () => {
    expect(nameProblem("x".repeat(GROUP_NAME_MAX + 1), TAKEN)).toBe(
      NAME_TOO_LONG,
    );
  });

  it("refuses a name another group holds, in any letter case and with blanks around it", () => {
    expect(nameProblem("kelompok garuda", TAKEN)).toBe(NAME_TAKEN);
    expect(nameProblem("  KP T1-D3PJK-01 ", TAKEN)).toBe(NAME_TAKEN);
  });
});
