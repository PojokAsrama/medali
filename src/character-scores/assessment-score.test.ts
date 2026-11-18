import { describe, expect, it } from "vitest";
import {
  levelOf,
  predicateOf,
  rerataFromTotal,
  rerataOf,
  type Scores,
} from "./assessment-score";

function scores(...each: [number, number, number, number, number, number]) {
  const [M, E, D, A, L, I] = each;
  return { M, E, D, A, L, I } satisfies Scores;
}

describe("rerataOf", () => {
  it("is the plain average of the six scores to two decimals", () => {
    expect(rerataOf(scores(80, 78, 84, 72, 82, 86))).toBe(80.33);
    expect(rerataOf(scores(85, 85, 85, 85, 85, 85))).toBe(85);
    expect(rerataOf(scores(40, 40, 40, 40, 40, 41))).toBe(40.17);
    expect(rerataOf(scores(70, 70, 70, 71, 71, 71))).toBe(70.5);
    expect(rerataOf(scores(30, 30, 30, 30, 30, 30))).toBe(30);
    expect(rerataOf(scores(0, 0, 0, 0, 0, 0))).toBe(0);
  });

  it("adds scores with decimals exactly", () => {
    expect(rerataOf(scores(85.25, 72.5, 90.1, 80, 84.99, 60.01))).toBe(78.81);
    expect(rerataOf(scores(84.99, 84.99, 84.99, 84.99, 84.99, 84.99))).toBe(
      84.99,
    );
  });

  it("is worked out the same from the total of the six", () => {
    expect(rerataFromTotal(482)).toBe(80.33);
    expect(rerataFromTotal(509.97)).toBe(85);
    expect(rerataFromTotal(509.96)).toBe(84.99);
  });
});

describe("predicateOf", () => {
  it("gives Perak to 80,33, from scores 80, 78, 84, 72, 82, 86", () => {
    expect(predicateOf(rerataOf(scores(80, 78, 84, 72, 82, 86)))).toBe(
      "silver",
    );
  });

  it("gives Emas to six scores of 85", () => {
    expect(predicateOf(rerataOf(scores(85, 85, 85, 85, 85, 85)))).toBe("gold");
  });

  it("gives Perlu pembinaan to six scores of 30, a Rerata of 30,00", () => {
    expect(predicateOf(rerataOf(scores(30, 30, 30, 30, 30, 30)))).toBe(
      "guidance",
    );
  });

  it("starts each predikat at its lowest Rerata: Emas 85, Perak 75, Perunggu 65", () => {
    expect(predicateOf(100)).toBe("gold");
    expect(predicateOf(85)).toBe("gold");
    expect(predicateOf(84.96)).toBe("silver");
    expect(predicateOf(84.99)).toBe("silver");
    expect(predicateOf(75)).toBe("silver");
    expect(predicateOf(74.99)).toBe("bronze");
    expect(predicateOf(65)).toBe("bronze");
    expect(predicateOf(64.99)).toBe("guidance");
    expect(predicateOf(0)).toBe("guidance");
  });

  it("follows the Rerata as shown with two decimals", () => {
    // 509.97 / 6 is 84.995, shown as 85,00: Emas.
    expect(predicateOf(rerataFromTotal(509.97))).toBe("gold");
    // 509.96 / 6 is 84.993…, shown as 84,99: Perak.
    expect(predicateOf(rerataFromTotal(509.96))).toBe("silver");
  });
});

describe("levelOf", () => {
  it("puts a score below 65 in level 1, 65–74,99 in 2, 75–84,99 in 3, and 85 and above in 4", () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(64.99)).toBe(1);
    expect(levelOf(65)).toBe(2);
    expect(levelOf(74.99)).toBe(2);
    expect(levelOf(75)).toBe(3);
    expect(levelOf(84.99)).toBe(3);
    expect(levelOf(85)).toBe(4);
    expect(levelOf(100)).toBe(4);
  });
});
