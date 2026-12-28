import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const STYLES = readFileSync(
  "src/features/counselling/month-calendar.module.css",
  "utf8",
);
const TOKENS = readFileSync("src/ui/tokens.css", "utf8");

function ruleOf(selector: string): string {
  const start = STYLES.indexOf(`\n${selector} {`);
  if (start === -1) throw new Error(`No rule ${selector}`);
  return STYLES.slice(start, STYLES.indexOf("}", start));
}

/** Where a token is set: on a computer, and in the phone rule. */
function placesOf(token: string, value: string): number {
  return TOKENS.indexOf(`${token}: ${value};`);
}

describe("the look of Kalender konseling", () => {
  const phone = TOKENS.indexOf("@media (max-width: 860px)");

  it("is a grid of weeks on a computer and a list of days on a phone", () => {
    expect(ruleOf(".grid")).toContain("display: var(--month-grid-display);");
    expect(ruleOf(".list")).toContain("display: var(--month-list-display);");
    expect(placesOf("--month-grid-display", "grid")).toBeLessThan(phone);
    expect(placesOf("--month-list-display", "none")).toBeLessThan(phone);
    expect(placesOf("--month-grid-display", "none")).toBeGreaterThan(phone);
    expect(placesOf("--month-list-display", "grid")).toBeGreaterThan(phone);
  });

  it("has seven columns that a long name cannot widen", () => {
    expect(ruleOf(".grid")).toContain(
      "grid-template-columns: repeat(7, minmax(0, 1fr));",
    );
    expect(ruleOf(".day")).toContain("min-width: 0;");
    expect(STYLES).toContain("overflow-wrap: anywhere;");
  });

  it("lets a day grow with its marks, so none is hidden", () => {
    expect(ruleOf(".day")).toContain("min-height: var(--month-day-height);");
    expect(ruleOf(".day")).not.toContain("overflow: hidden");
    expect(ruleOf(".day")).not.toMatch(/\n\s*height:/);
  });

  it("tells a waiting mark from an agreed one by its line as well as its colour", () => {
    expect(STYLES).toContain(".marks .mark.waiting,");
    expect(STYLES).toContain("border-style: dashed;");
    expect(STYLES).toContain("background: var(--mark-waiting-fill);");
    expect(STYLES).toContain("background: var(--mark-agreed-fill);");
  });
});
