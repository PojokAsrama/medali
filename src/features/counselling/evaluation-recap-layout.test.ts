import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const STYLES = readFileSync(
  "src/features/counselling/evaluation.module.css",
  "utf8",
);
const TOKENS = readFileSync("src/ui/tokens.css", "utf8");
const PICK = readFileSync(
  "src/features/counselling/evaluation-recap-pick.tsx",
  "utf8",
);

describe("the choices above Rekap Evaluasi Konseling", () => {
  it("stand side by side on a computer and one under the other on a phone", () => {
    expect(PICK).toContain("styles.picks");
    expect(STYLES).toContain("flex-direction: var(--recap-picks-direction);");
    const phone = TOKENS.indexOf("@media (max-width: 860px)");
    const computer = TOKENS.indexOf("--recap-picks-direction: row;");
    const onPhone = TOKENS.indexOf("--recap-picks-direction: column;");
    expect(computer).toBeGreaterThan(-1);
    expect(computer).toBeLessThan(phone);
    expect(onPhone).toBeGreaterThan(phone);
  });
});
