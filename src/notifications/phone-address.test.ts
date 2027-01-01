import { describe, expect, it } from "vitest";
import { parsePhoneAddress } from "./phone-address";

const SENT = {
  endpoint: "https://fcm.googleapis.com/fcm/send/uji",
  p256dh:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
};

describe("parsePhoneAddress", () => {
  it.each([
    SENT.endpoint,
    "https://web.push.apple.com/uji",
    "https://updates.push.services.mozilla.com/wpush/v2/uji",
    "https://sin.notify.windows.com/w/?token=uji",
  ])("takes %s", (endpoint) => {
    expect(parsePhoneAddress({ ...SENT, endpoint })).toEqual({
      ok: true,
      value: { ...SENT, endpoint },
    });
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/uji",
    "https://fcm.googleapis.com:8443/uji",
    "https://orang@fcm.googleapis.com/uji",
    "https://fcm.googleapis.com.contoh.example/uji",
    "https://contohnotify.windows.com/uji",
    "https://localhost/uji",
    "https://169.254.169.254/latest",
    "medali-files:9000",
    `https://fcm.googleapis.com/${"a".repeat(1100)}`,
    "",
  ])("refuses the address %s", (endpoint) => {
    expect(parsePhoneAddress({ ...SENT, endpoint }).ok).toBe(false);
  });

  it.each([
    null,
    "teks",
    {},
    { ...SENT, p256dh: "pendek" },
    { ...SENT, p256dh: `B${"A".repeat(86)}` },
    { ...SENT, auth: 5 },
    { ...SENT, auth: `${SENT.auth}A` },
  ])("refuses what is not a phone: %j", (sent) => {
    expect(parsePhoneAddress(sent).ok).toBe(false);
  });
});
