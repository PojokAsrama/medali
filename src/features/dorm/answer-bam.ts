import { createHash } from "node:crypto";
import { OUTSIDE_READERS } from "@/auth/outside-readers";
import { holdsKey } from "@/auth/read-key";
import type { Database } from "@/db/connect";
import { limitPerMinute } from "./bam-read-limit";
import { type BamState, readBamState } from "./bam-state";

/** The BAM web reads once a minute; the rest is room to try again. */
const READS_PER_MINUTE = 10;
const REFUSAL_LINES_PER_MINUTE = 1;

/** The state is private: no server in between may keep a copy. */
const PRIVATE = { "Cache-Control": "private, no-store" };

export interface BamReading {
  /** Asked for only once the key is right and the limit is not reached. */
  database: () => Database;
  key: string | null;
  now: () => Date;
  log: (line: string) => void;
}

function fingerprintOf(body: string): string {
  return `"${createHash("sha256").update(body).digest("base64url")}"`;
}

/**
 * Whether the reader already has this state. A server in between may mark
 * the fingerprint as weak, with W/ in front; it still names the same state.
 */
function alreadyHas(sent: string | null, fingerprint: string): boolean {
  if (sent === null) return false;
  const known = sent.split(",").map((each) => each.trim().replace(/^W\//, ""));
  return known.includes(fingerprint);
}

function refusal(status: 401 | 429, says: string, more = {}): Response {
  return Response.json(
    { galat: says },
    { status, headers: { ...PRIVATE, ...more } },
  );
}

function rowsWords(state: BamState): string {
  return `${state.izin.length} leaves, ${state.sakit.length} health statuses`;
}

/**
 * Makes the answer of the address the BAM web reads: the whole state, or
 * "nothing changed" with no data to a reader that already has it. A
 * request without the right key, or over the limit, is refused before the
 * database is asked. Each read leaves one line in the log, and refusals
 * at most one a minute, never with a key, a NIM or a name.
 */
export function bamAnswerer(reading: BamReading) {
  const isWithinLimit = limitPerMinute(READS_PER_MINUTE);
  const mayLogRefusal = limitPerMinute(REFUSAL_LINES_PER_MINUTE);

  function logRefusal(now: Date, why: string): void {
    if (!mayLogRefusal(now)) return;
    reading.log(`BAM reading at ${now.toISOString()}: refused, ${why}.`);
  }

  return async function answer(request: Request): Promise<Response> {
    const now = reading.now();
    if (!holdsKey(request.headers.get("authorization"), reading.key)) {
      logRefusal(now, "no right key");
      return refusal(401, "Kunci tidak dikenali.");
    }
    if (!isWithinLimit(now)) {
      logRefusal(now, "too many reads");
      return refusal(429, "Terlalu sering dibaca.", { "Retry-After": "60" });
    }
    const { reads } = OUTSIDE_READERS.bam_web;
    const state = await readBamState(reading.database(), reads, now);
    const body = JSON.stringify(state);
    const headers = { ...PRIVATE, ETag: fingerprintOf(body) };
    const isUnchanged = alreadyHas(
      request.headers.get("if-none-match"),
      headers.ETag,
    );
    const result = isUnchanged ? "nothing changed" : "sent";
    reading.log(
      `BAM reading at ${now.toISOString()}: ${result}, ${rowsWords(state)}.`,
    );
    if (isUnchanged) return new Response(null, { status: 304, headers });
    return new Response(body, {
      headers: { ...headers, "Content-Type": "application/json" },
    });
  };
}
