import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rulesOf } from "@/ui/css-rules";

const STYLES = readFileSync(
  "src/features/cohort-assignments/cohort-assignments.module.css",
  "utf8",
);
const MENTOR_STEP = readFileSync(
  "src/features/cohort-assignments/mentor-step-panel.tsx",
  "utf8",
);

function rule(selector: string) {
  const found = rulesOf(STYLES).find((one) => one.selector === selector);
  if (!found) throw new Error(`${selector} is not in the style file.`);
  return found.declarations;
}

describe("the buttons that change the groups of a draft, on a phone", () => {
  it.each([".headActions", ".groupActions"])(
    "%s fold onto more lines instead of scrolling sideways",
    (selector) => {
      expect(rule(selector).get("display")).toBe("flex");
      expect(rule(selector).get("flex-wrap")).toBe("wrap");
    },
  );

  it("keeps a choice of a group or a member no wider than the screen", () => {
    expect(rule(".fit").get("max-width")).toBe("100%");
  });

  it("puts the mentor choice under its title, so a long mentor name has the whole width", () => {
    expect(MENTOR_STEP).toMatch(
      /<table\s+className=.*shared\.stacked.*shared\.titlesAbove/,
    );
  });
});
