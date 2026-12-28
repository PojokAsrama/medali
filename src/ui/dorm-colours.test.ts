import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import {
  inForce,
  type NamedValues,
  namedValuesIn,
  resolvedValue,
  tokenBlocks,
} from "./tokens-read";

const DARK_RULE = "@media (prefers-color-scheme: dark)";

const tokens = tokenBlocks(readFileSync("src/ui/tokens.css", "utf8"));
const [lightPart = "", darkPart = ""] = readFileSync(
  "src/ui/dorm-colours.css",
  "utf8",
).split(DARK_RULE);
const dormLight = namedValuesIn(lightPart);
const dormDark = namedValuesIn(darkPart);

const LIGHT = inForce(tokens.light, dormLight);
const DARK = inForce(
  inForce(inForce(tokens.light, tokens.dark), dormLight),
  dormDark,
);

const MODES: [string, NamedValues][] = [
  ["light", LIGHT],
  ["dark", DARK],
];

/** Text and what it stands on, all of them on the screens of Asrama. */
const READ_TOGETHER: [string, string][] = [
  ["--ink", "--bg"],
  ["--ink", "--surface"],
  ["--muted", "--bg"],
  ["--muted", "--surface"],
  ["--navy", "--bg"],
  ["--navy", "--goldsoft"],
  ["--navy3", "--surface"],
  ["--gold-ink", "--surface"],
  ["--surface", "--navy"],
  ["--sideink", "--side"],
  ["--sidemuted", "--side"],
  ["--side", "--gold"],
];

const MEANINGS = /^--(ok|warn|bad|badge-|zone-|mark-|reviewer-|v[MEALI]$)/;

describe("the colours of Asrama", () => {
  it.each(MODES)(
    "read well on what they stand on in %s mode",
    (_mode, named) => {
      for (const [text, back] of READ_TOGETHER) {
        const ratio = contrastRatio(
          resolvedValue(text, named),
          resolvedValue(back, named),
        );
        expect(ratio, `${text} on ${back}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it("only replace names the app has, and leave the colours with a meaning", () => {
    for (const name of [...dormLight.keys(), ...dormDark.keys()]) {
      expect(tokens.light.has(name), name).toBe(true);
      expect(name).not.toMatch(MEANINGS);
    }
  });

  it("give dark mode a value of its own for every page colour that tokens.css changes there", () => {
    const changed = [...dormLight.keys()].filter((name) =>
      tokens.dark.has(name),
    );

    expect(changed.filter((name) => !dormDark.has(name))).toEqual([]);
  });

  it.each(["good", "warning", "bad", "severe", "plain"])(
    "keep the %s badge at a contrast of 4.5 or more",
    (kind) => {
      for (const [, named] of MODES) {
        const ink = resolvedValue(`--badge-${kind}-ink`, named);
        const back = resolvedValue(`--badge-${kind}-bg`, named);
        expect(contrastRatio(ink, back)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
