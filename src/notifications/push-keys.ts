import { createECDH } from "node:crypto";

/**
 * The pair of keys that proves to a notification service that a message
 * is from MEDALI. Phones are tied to the public one when they are turned
 * on, so a new pair means that everyone turns theirs on again.
 */
export interface PushKeys {
  /** The point on the curve P-256, 65 bytes in base64url. */
  publicKey: string;
  /** The secret number, 32 bytes in base64url. */
  privateKey: string;
}

const PUBLIC_KEY = /^B[A-Za-z0-9_-]{86}$/;
const PRIVATE_KEY = /^[A-Za-z0-9_-]{43}$/;
const COORDINATE_BYTES = 32;
/** What Node calls the curve P-256. */
const CURVE = "prime256v1";

/** The private key as the signing library takes it. */
export function privateJwkOf(keys: PushKeys) {
  const point = Buffer.from(keys.publicKey, "base64url");
  return {
    kty: "EC",
    crv: "P-256",
    x: point.subarray(1, 1 + COORDINATE_BYTES).toString("base64url"),
    y: point.subarray(1 + COORDINATE_BYTES).toString("base64url"),
    d: keys.privateKey,
  };
}

/** Whether both keys are well formed and belong together. */
export function isKeyPair(keys: PushKeys): boolean {
  if (!PUBLIC_KEY.test(keys.publicKey)) return false;
  if (!PRIVATE_KEY.test(keys.privateKey)) return false;
  const pair = createECDH(CURVE);
  try {
    pair.setPrivateKey(keys.privateKey, "base64url");
  } catch {
    return false;
  }
  return pair.getPublicKey("base64url") === keys.publicKey;
}

export function newPushKeys(): PushKeys {
  const pair = createECDH(CURVE);
  const publicKey = pair.generateKeys("base64url");
  // A small number comes without its leading zeros, which are part of it.
  const secret = pair.getPrivateKey("hex").padStart(2 * COORDINATE_BYTES, "0");
  return {
    publicKey,
    privateKey: Buffer.from(secret, "hex").toString("base64url"),
  };
}
