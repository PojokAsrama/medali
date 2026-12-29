import { createHash, timingSafeEqual } from "node:crypto";

const BEARER = /^Bearer (\S+)$/;

function digestOf(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

/**
 * Whether the "Authorization" header of a request holds the key of an app
 * outside MEDALI. No key set refuses every request. The two are compared
 * as digests, so the time it takes tells nothing about the key, not even
 * its length.
 */
export function holdsKey(sent: string | null, key: string | null): boolean {
  if (key === null || sent === null) return false;
  const [, sentKey] = BEARER.exec(sent) ?? [];
  if (sentKey === undefined) return false;
  return timingSafeEqual(digestOf(sentKey), digestOf(key));
}
