import { createPublicKey } from "node:crypto";
import { jwtVerify } from "jose";
import { describe, expect, it } from "vitest";
import { newPushKeys, privateJwkOf } from "./push-keys";
import { pushSender } from "./push-sender";

const PHONE = {
  endpoint: "https://web.push.apple.com/uji",
  p256dh:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
};
const MESSAGE = { title: "Uji", body: "Isi uji", path: "/buka/kegiatan" };
const KEYS = newPushKeys();

function answering(status: number) {
  const requests: { url: string; init: RequestInit }[] = [];
  const send = (async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    return new Response(null, { status });
  }) as typeof fetch;
  return { requests, send };
}

describe("pushSender", () => {
  it("sends a locked message with a proof signed for that service", async () => {
    const { requests, send } = answering(201);

    expect(await pushSender(KEYS, send)(PHONE, MESSAGE, 60)).toBe("sent");

    const [request] = requests;
    expect(request?.url).toBe(PHONE.endpoint);
    const headers = new Headers(request?.init.headers);
    expect(headers.get("TTL")).toBe("60");
    expect(headers.get("Content-Encoding")).toBe("aes128gcm");
    const [, proof = "", key] =
      /^vapid t=(.+), k=(.+)$/.exec(headers.get("Authorization") ?? "") ?? [];
    expect(key).toBe(KEYS.publicKey);
    const { payload } = await jwtVerify(
      proof,
      createPublicKey({ key: privateJwkOf(KEYS), format: "jwk" }),
      { audience: "https://web.push.apple.com" },
    );
    expect(payload.sub).toBe("https://medali.site");
    expect(payload.exp).toBeLessThanOrEqual(Date.now() / 1000 + 24 * 60 * 60);
    const body = Buffer.from(request?.init.body as Uint8Array);
    expect(body.includes("Isi uji")).toBe(false);
  });

  it.each([
    [200, "sent"],
    [404, "gone"],
    [410, "gone"],
    [429, "busy"],
    [503, "busy"],
    [403, "refused"],
  ])("reads the answer %i as %s", async (status, result) => {
    const { send } = answering(status);
    expect(await pushSender(KEYS, send)(PHONE, MESSAGE, 60)).toBe(result);
  });

  it("refuses a phone whose key cannot lock a message, and sends nothing", async () => {
    const { requests, send } = answering(201);
    const broken = { ...PHONE, p256dh: `B${"A".repeat(86)}` };
    expect(await pushSender(KEYS, send)(broken, MESSAGE, 60)).toBe("refused");
    expect(requests).toEqual([]);
  });

  it("takes a service that cannot be reached as busy", async () => {
    const send = (async () => {
      throw new Error("no connection");
    }) as typeof fetch;
    expect(await pushSender(KEYS, send)(PHONE, MESSAGE, 60)).toBe("busy");
  });
});
