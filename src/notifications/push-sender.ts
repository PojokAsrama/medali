import { importJWK, SignJWT } from "jose";
import { lockMessage } from "./lock-message";
import type { PhoneAddress } from "./phone-address";
import { type PushKeys, privateJwkOf } from "./push-keys";

/** What a notification shows, and where pressing it goes. */
export interface PushMessage {
  title: string;
  body: string;
  /** An address of the app itself, such as /buka/kegiatan. */
  path: string;
}

/**
 * What became of a message: brought to the service, refused because the
 * phone is no longer there, not taken for now, or refused for good.
 */
export type SendResult = "sent" | "gone" | "busy" | "refused";

/** Sends one message to one phone. The checks put a stand-in here. */
export type PushSender = (
  phone: PhoneAddress,
  message: PushMessage,
  /** How long the service keeps trying while the phone is off. */
  keepSeconds: number,
) => Promise<SendResult>;

/** Who a service can turn to about the messages. */
const CONTACT = "https://medali.site";
const HOUR_SECONDS = 60 * 60;
/** A service takes a proof of at most 24 hours. */
const PROOF_SECONDS = 12 * HOUR_SECONDS;
const PROOF_USED_SECONDS = HOUR_SECONDS;
const TIMEOUT_MS = 10_000;

function resultOf(status: number): SendResult {
  if (status >= 200 && status < 300) return "sent";
  if (status === 404 || status === 410) return "gone";
  if (status === 429 || status >= 500) return "busy";
  return "refused";
}

interface Proof {
  text: string;
  madeAt: number;
}

/** Signs the proof a service asks for, and keeps it for an hour. */
function proofMaker(keys: PushKeys) {
  const signingKey = importJWK(privateJwkOf(keys), "ES256");
  const made = new Map<string, Proof>();
  return async (service: string): Promise<string> => {
    const now = Math.floor(Date.now() / 1000);
    const kept = made.get(service);
    if (kept && now - kept.madeAt < PROOF_USED_SECONDS) return kept.text;
    const text = await new SignJWT({})
      .setProtectedHeader({ typ: "JWT", alg: "ES256" })
      .setAudience(service)
      .setSubject(CONTACT)
      .setExpirationTime(now + PROOF_SECONDS)
      .sign(await signingKey);
    made.set(service, { text, madeAt: now });
    return text;
  };
}

export function pushSender(
  keys: PushKeys,
  send: typeof fetch = fetch,
): PushSender {
  const proofFor = proofMaker(keys);
  return async (phone, message, keepSeconds) => {
    let proof: string;
    let body: Uint8Array<ArrayBuffer>;
    try {
      proof = await proofFor(new URL(phone.endpoint).origin);
      body = new Uint8Array(lockMessage(JSON.stringify(message), phone));
    } catch {
      // Only this phone goes without; the others still get theirs.
      return "refused";
    }
    try {
      const answer = await send(phone.endpoint, {
        method: "POST",
        headers: {
          Authorization: `vapid t=${proof}, k=${keys.publicKey}`,
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: String(keepSeconds),
          // A phone that sleeps shows it at once, not when it is next used.
          Urgency: "high",
        },
        body,
        // The address was checked; one it points on to was not.
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      await answer.body?.cancel();
      return resultOf(answer.status);
    } catch {
      // The fault may name the phone's address, so it is not logged.
      return "busy";
    }
  };
}
