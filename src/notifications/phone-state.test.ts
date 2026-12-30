import { describe, expect, it } from "vitest";
import { type PhoneFacts, phoneStateOf } from "./phone-state";

const ANDROID: PhoneFacts = {
  canNotify: true,
  isIphone: false,
  fromHomeScreen: false,
  permission: "granted",
  hasSubscription: true,
};

describe("phoneStateOf", () => {
  it("is on when the server and the browser agree", () => {
    expect(phoneStateOf(ANDROID, true)).toBe("on");
    expect(phoneStateOf(ANDROID, false)).toBe("off");
    expect(phoneStateOf({ ...ANDROID, hasSubscription: false }, true)).toBe(
      "off",
    );
    expect(phoneStateOf({ ...ANDROID, permission: "default" }, true)).toBe(
      "off",
    );
  });

  it("tells a phone that blocks them, and a browser that has none", () => {
    expect(phoneStateOf({ ...ANDROID, permission: "denied" }, true)).toBe(
      "blocked",
    );
    expect(phoneStateOf({ ...ANDROID, canNotify: false }, false)).toBe(
      "unable",
    );
  });

  it("asks an iPhone to be opened from its home screen first", () => {
    const iphone = { ...ANDROID, isIphone: true };
    expect(phoneStateOf({ ...iphone, canNotify: false }, false)).toBe(
      "install",
    );
    expect(phoneStateOf({ ...iphone, fromHomeScreen: true }, true)).toBe("on");
  });
});
