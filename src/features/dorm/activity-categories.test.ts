import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/ui/contrast";
import { inForce, resolvedValue, tokenBlocks } from "@/ui/tokens-read";
import { ACTIVITY_CATEGORIES } from "./activity-ids";

const TOKENS = tokenBlocks(readFileSync("src/ui/tokens.css", "utf8"));
const MODES = [
  ["light", TOKENS.light],
  ["dark", inForce(TOKENS.light, TOKENS.dark)],
] as const;
const STYLES = readFileSync(
  "src/features/dorm/activity-categories.module.css",
  "utf8",
);

/** The name of the colour a Kategori takes for its fill or its words. */
function colourOf(category: string, part: "fill" | "ink"): string {
  const rule = STYLES.match(new RegExp(`\\.${category} \\{([^}]*)\\}`))?.[1];
  return rule?.match(new RegExp(`--kind-${part}: var\\(([^)]+)\\)`))?.[1] ?? "";
}

describe("the colours of the Kategori of dorm activities", () => {
  it.each(MODES)(
    "read well and differ from each other in %s mode",
    (_, named) => {
      const fills = ACTIVITY_CATEGORIES.map((category) =>
        resolvedValue(colourOf(category, "fill"), named),
      );
      const inks = ACTIVITY_CATEGORIES.map((category) =>
        resolvedValue(colourOf(category, "ink"), named),
      );

      expect(new Set(fills).size).toBe(ACTIVITY_CATEGORIES.length);
      for (const [place, fill] of fills.entries()) {
        expect(contrastRatio(inks[place] ?? "", fill)).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    },
  );
});
