import { describe, expect, it } from "vitest";
import { notificationKeysOf } from "@/settings";
import { newPushKeys } from "./push-keys";
import { hasSomeNotificationKey, keepsRunning } from "./start-clock";

describe("when notifications are sent", () => {
  it("looks at the clock only where the app runs all the time", () => {
    expect(keepsRunning("campus")).toBe(true);
    expect(keepsRunning("render-preview")).toBe(true);
    expect(keepsRunning("local")).toBe(true);
    expect(keepsRunning("pr-preview")).toBe(false);
    expect(keepsRunning("main-preview")).toBe(false);
  });

  it("is off without two keys that belong together", () => {
    const { publicKey, privateKey } = newPushKeys();
    const env = {
      NOTIFICATION_PUBLIC_KEY: ` ${publicKey}\n`,
      NOTIFICATION_PRIVATE_KEY: privateKey,
    };
    expect(notificationKeysOf(env)).toEqual({ publicKey, privateKey });
    expect(notificationKeysOf({})).toBeNull();
    const half = { ...env, NOTIFICATION_PRIVATE_KEY: "" };
    expect(notificationKeysOf(half)).toBeNull();
    const mixed = {
      ...env,
      NOTIFICATION_PRIVATE_KEY: newPushKeys().privateKey,
    };
    expect(notificationKeysOf(mixed)).toBeNull();
    expect(hasSomeNotificationKey(half)).toBe(true);
    expect(hasSomeNotificationKey({})).toBe(false);
  });
});
