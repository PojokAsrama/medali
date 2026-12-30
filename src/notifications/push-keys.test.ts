import { describe, expect, it } from "vitest";
import { isKeyPair, newPushKeys } from "./push-keys";

describe("the keys of the notifications", () => {
  it("are made as a pair that belongs together", () => {
    const keys = newPushKeys();
    expect(isKeyPair(keys)).toBe(true);
    expect(newPushKeys()).not.toEqual(keys);
  });

  it("are refused when they are of two pairs, cut short or empty", () => {
    const keys = newPushKeys();
    const other = newPushKeys();
    expect(isKeyPair({ ...keys, privateKey: other.privateKey })).toBe(false);
    expect(isKeyPair({ ...keys, publicKey: keys.publicKey.slice(0, -1) })).toBe(
      false,
    );
    expect(isKeyPair({ publicKey: "", privateKey: "" })).toBe(false);
  });
});
