import { describe, expect, it } from "vitest";
import { takeInstallHint } from "./install-hint-rule";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile";
const LAPTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

function storage(): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  } as unknown as Storage;
}

const onIphone = { userAgent: IPHONE, fromHomeScreen: false };

describe("the hint to add MEDALI to an iPhone", () => {
  it("shows the first time, and never again on that phone", () => {
    const phone = storage();

    expect(takeInstallHint(onIphone, phone)).toBe(true);
    expect(takeInstallHint(onIphone, phone)).toBe(false);
  });

  it.each([
    ["on Android", { userAgent: ANDROID, fromHomeScreen: false }],
    ["on a computer", { userAgent: LAPTOP, fromHomeScreen: false }],
    ["from the home screen", { userAgent: IPHONE, fromHomeScreen: true }],
  ])("does not show %s", (_place, visit) => {
    expect(takeInstallHint(visit, storage())).toBe(false);
  });

  it("does not show where the phone cannot note that it did", () => {
    expect(takeInstallHint(onIphone, null)).toBe(false);

    const full = storage();
    full.setItem = () => {
      throw new Error("full");
    };
    expect(takeInstallHint(onIphone, full)).toBe(false);
  });
});
