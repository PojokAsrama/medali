import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { notificationKindsOff, notificationPhones } from "@/db/schema";
import type { NotificationKind } from "./kind-ids";
import type { PhoneAddress } from "./phone-address";

/** How many phones of one person get notifications. */
export const PHONES_MAX = 5;

const TOKEN_BYTES = 32;

/** The random text a turned-on phone holds. It is never kept as it is. */
export function newPhoneToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

function hashOf(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A phone as the sender reads it. */
export interface StoredPhone extends PhoneAddress {
  id: string;
  accountId: string;
}

const PHONE = {
  id: notificationPhones.id,
  accountId: notificationPhones.accountId,
  endpoint: notificationPhones.endpoint,
  p256dh: notificationPhones.p256dh,
  auth: notificationPhones.auth,
};

/** The phones of an account past the newest five are dropped. */
async function dropOldPhones(db: Database, accountId: string): Promise<void> {
  const phones = await db
    .select({ id: notificationPhones.id })
    .from(notificationPhones)
    .where(eq(notificationPhones.accountId, accountId))
    .orderBy(desc(notificationPhones.turnedOnAt), desc(notificationPhones.id));
  await forgetPhones(
    db,
    phones.slice(PHONES_MAX).map((phone) => phone.id),
  );
}

/**
 * Turns the notifications of an account on for a phone, which is then
 * known by the token given. The phone stops being anyone else's: what it
 * was known by before, `oldToken` or its address, is forgotten.
 */
export async function turnOnPhone(
  db: Database,
  accountId: string,
  phone: PhoneAddress,
  tokens: { token: string; oldToken: string | undefined },
  now: Date,
): Promise<void> {
  const { token, oldToken } = tokens;
  await db.transaction(async (tx) => {
    const isOldToken =
      oldToken === undefined
        ? undefined
        : eq(notificationPhones.tokenHash, hashOf(oldToken));
    await tx
      .delete(notificationPhones)
      .where(or(eq(notificationPhones.endpoint, phone.endpoint), isOldToken));
    await tx.insert(notificationPhones).values({
      ...phone,
      accountId,
      tokenHash: hashOf(token),
      turnedOnAt: now,
    });
    await dropOldPhones(tx, accountId);
  });
}

/** The phone known by a token, when it is turned on for the account. */
export async function findOwnPhone(
  db: Database,
  accountId: string,
  token: string | undefined,
): Promise<StoredPhone | null> {
  if (token === undefined) return null;
  const [phone] = await db
    .select(PHONE)
    .from(notificationPhones)
    .where(
      and(
        eq(notificationPhones.tokenHash, hashOf(token)),
        eq(notificationPhones.accountId, accountId),
      ),
    )
    .limit(1);
  return phone ?? null;
}

/** Stops the notifications of the phone known by a token. */
export async function turnOffPhone(db: Database, token: string): Promise<void> {
  await db
    .delete(notificationPhones)
    .where(eq(notificationPhones.tokenHash, hashOf(token)));
}

/** Stops the notifications of an account on every phone. */
export async function turnOffPhonesOf(
  db: Database,
  accountId: string,
): Promise<void> {
  await db
    .delete(notificationPhones)
    .where(eq(notificationPhones.accountId, accountId));
}

/**
 * Stops the notifications of a phone when they are another account's than
 * the one that just signed in on it, and tells whether they were.
 */
export async function turnOffPhoneOfOthers(
  db: Database,
  token: string,
  accountId: string,
): Promise<boolean> {
  const stopped = await db
    .delete(notificationPhones)
    .where(
      and(
        eq(notificationPhones.tokenHash, hashOf(token)),
        ne(notificationPhones.accountId, accountId),
      ),
    )
    .returning({ id: notificationPhones.id });
  return stopped.length > 0;
}

export async function forgetPhones(
  db: Database,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;
  await db
    .delete(notificationPhones)
    .where(inArray(notificationPhones.id, [...ids]));
}

export async function readPhonesOf(
  db: Database,
  accountIds: readonly string[],
): Promise<StoredPhone[]> {
  if (accountIds.length === 0) return [];
  return db
    .select(PHONE)
    .from(notificationPhones)
    .where(inArray(notificationPhones.accountId, [...accountIds]));
}

/** The kinds an account turned off. */
export async function readKindsOff(
  db: Database,
  accountId: string,
): Promise<NotificationKind[]> {
  const rows = await db
    .select({ kind: notificationKindsOff.kind })
    .from(notificationKindsOff)
    .where(eq(notificationKindsOff.accountId, accountId));
  return rows.map((row) => row.kind);
}

export async function setKind(
  db: Database,
  accountId: string,
  kind: NotificationKind,
  isOn: boolean,
): Promise<void> {
  if (!isOn) {
    await db
      .insert(notificationKindsOff)
      .values({ accountId, kind })
      .onConflictDoNothing();
    return;
  }
  await db
    .delete(notificationKindsOff)
    .where(
      and(
        eq(notificationKindsOff.accountId, accountId),
        eq(notificationKindsOff.kind, kind),
      ),
    );
}
