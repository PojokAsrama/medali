import { createECDH } from "node:crypto";
import { describe, expect, it } from "vitest";
import { lockMessage } from "./lock-message";

// The example of RFC 8291, section 5. These keys are published there.
const PHONE = {
  p256dh:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
};
const SECRETS = {
  salt: Buffer.from("DGv6ra1nlYgDCS1FRnbzlw", "base64url"),
  privateKey: Buffer.from(
    "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    "base64url",
  ),
};
const TEXT = "When I grow up, I want to be a watermelon";
const LOCKED =
  "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN";

describe("lockMessage", () => {
  it("locks the example of the standard to its very bytes", () => {
    expect(lockMessage(TEXT, PHONE, SECRETS).toString("base64url")).toBe(
      LOCKED,
    );
  });

  it("never locks the same message the same way twice", () => {
    const first = lockMessage(TEXT, PHONE);
    const second = lockMessage(TEXT, PHONE);
    expect(first.equals(second)).toBe(false);
    expect(first.includes(TEXT)).toBe(false);
  });

  it("takes the key of any phone", () => {
    const phone = createECDH("prime256v1");
    const p256dh = phone.generateKeys().toString("base64url");
    expect(() => lockMessage(TEXT, { ...PHONE, p256dh })).not.toThrow();
  });
});
