import { ECDH } from "node:crypto";
import type { Parsed } from "@/parsed";
import type { PhoneKeys } from "./lock-message";

/** Where and how a phone is reached, as its browser gave it. */
export interface PhoneAddress extends PhoneKeys {
  /** The address at the notification service of its browser. */
  endpoint: string;
}

/**
 * The notification services of the browsers: Google, Mozilla, Apple and
 * Microsoft. The server sends to the address a browser gave it, so any
 * other address is refused, or the server could be made to reach it.
 */
const SERVICE_HOSTS = [
  "fcm.googleapis.com",
  "jmt17.google.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
];
const SERVICE_HOST_ENDINGS = [".push.apple.com", ".notify.windows.com"];

const ENDPOINT_MAX_LENGTH = 1024;
/** An uncompressed point on P-256: 65 bytes, the first of them 4. */
const P256DH = /^B[A-Za-z0-9_-]{86}$/;
/** 16 bytes. */
const AUTH = /^[A-Za-z0-9_-]{22}$/;

const REFUSED = {
  ok: false,
  error: "Browser di HP ini tidak dikenali. Coba dengan Chrome atau Safari.",
} as const;

function isServiceAddress(sent: string): boolean {
  if (sent.length > ENDPOINT_MAX_LENGTH || !URL.canParse(sent)) return false;
  const { protocol, hostname, port, username, password } = new URL(sent);
  if (protocol !== "https:" || port !== "") return false;
  if (username !== "" || password !== "") return false;
  return (
    SERVICE_HOSTS.includes(hostname) ||
    SERVICE_HOST_ENDINGS.some((ending) => hostname.endsWith(ending))
  );
}

/** Whether a key lies on the curve: a message cannot be locked otherwise. */
function isOnCurve(key: string): boolean {
  try {
    ECDH.convertKey(key, "prime256v1", "base64url");
    return true;
  } catch {
    return false;
  }
}

/** What a browser sent, checked. It comes from outside and may be anything. */
export function parsePhoneAddress(sent: unknown): Parsed<PhoneAddress> {
  if (typeof sent !== "object" || sent === null) return REFUSED;
  const { endpoint, p256dh, auth } = sent as Record<string, unknown>;
  if (typeof endpoint !== "string" || !isServiceAddress(endpoint)) {
    return REFUSED;
  }
  if (typeof p256dh !== "string" || !P256DH.test(p256dh)) return REFUSED;
  if (!isOnCurve(p256dh)) return REFUSED;
  if (typeof auth !== "string" || !AUTH.test(auth)) return REFUSED;
  return { ok: true, value: { endpoint, p256dh, auth } };
}
