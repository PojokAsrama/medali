import {
  and,
  eq,
  inArray,
  isNull,
  lt,
  notExists,
  notInArray,
  sql,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import {
  accounts,
  notificationKindsOff,
  notificationPhones,
  notificationSends,
} from "@/db/schema";
import { type Due, dueAt, type SendTime } from "./due";
import type { NotificationKind } from "./kind-ids";
import { forgetPhones, readPhonesOf, type StoredPhone } from "./phones";
import type { PushMessage, PushSender } from "./push-sender";

/** Someone who may get a notification. */
export interface Receiver {
  accountId: string;
  /** Null for an account that is not a student. */
  studentId: string | null;
}

/**
 * A kind that is sent at an hour of every day. A new kind says when, and
 * what each person gets; the sending is the same for all.
 */
export interface ScheduledKind {
  kind: NotificationKind;
  sendTime: SendTime;
  /**
   * What each of these people gets on a day, by their account. Someone
   * who is left out gets nothing that day.
   */
  messagesFor(
    db: Database,
    receivers: readonly Receiver[],
    day: string,
  ): Promise<Map<string, PushMessage>>;
}

/** How the sending goes; the checks give a clock and waits of their own. */
export interface SendTools {
  send: PushSender;
  now: () => Date;
  wait: (milliseconds: number) => Promise<void>;
}

const BATCH = 50;
const AT_ONCE = 10;
/** A busy service is asked again after each of these. */
const RETRY_WAITS_MS = [5_000, 30_000];
const KEPT_DAYS = 30;

/**
 * The people with a phone turned on who were not handled yet for a kind
 * on a day and did not turn the kind off, some at a time. Those in
 * `putOff` wait for the next minute.
 */
async function readWaiting(
  db: Database,
  kind: NotificationKind,
  day: string,
  putOff: readonly string[],
): Promise<Receiver[]> {
  const off = db
    .select({ one: sql`1` })
    .from(notificationKindsOff)
    .where(
      and(
        eq(notificationKindsOff.accountId, accounts.id),
        eq(notificationKindsOff.kind, kind),
      ),
    );
  const handled = db
    .select({ one: sql`1` })
    .from(notificationSends)
    .where(
      and(
        eq(notificationSends.accountId, accounts.id),
        eq(notificationSends.kind, kind),
        eq(notificationSends.day, day),
      ),
    );
  return db
    .selectDistinct({ accountId: accounts.id, studentId: accounts.studentId })
    .from(notificationPhones)
    .innerJoin(accounts, eq(accounts.id, notificationPhones.accountId))
    .where(
      and(
        isNull(accounts.deletedAt),
        notInArray(accounts.id, [...putOff]),
        notExists(off),
        notExists(handled),
      ),
    )
    .limit(BATCH);
}

/**
 * Notes these people as handled, and gives those this copy of the app may
 * send to: one another copy noted first is not among them.
 */
async function claim(
  db: Database,
  kind: NotificationKind,
  day: string,
  receivers: readonly Receiver[],
): Promise<string[]> {
  const claimed = await db
    .insert(notificationSends)
    .values(receivers.map(({ accountId }) => ({ kind, day, accountId })))
    .onConflictDoNothing()
    .returning({ accountId: notificationSends.accountId });
  return claimed.map((row) => row.accountId);
}

/** Takes back the note of people no service took a message for. */
async function release(
  db: Database,
  kind: NotificationKind,
  day: string,
  accountIds: readonly string[],
): Promise<void> {
  if (accountIds.length === 0) return;
  await db
    .delete(notificationSends)
    .where(
      and(
        eq(notificationSends.kind, kind),
        eq(notificationSends.day, day),
        inArray(notificationSends.accountId, [...accountIds]),
      ),
    );
}

interface Letter {
  phone: StoredPhone;
  message: PushMessage;
}

/** What was left after one round of sending. */
interface Round {
  sentTo: string[];
  busy: Letter[];
  goneIds: string[];
  refused: number;
}

/** Sends letters, a few at once, so the app stays quick for its users. */
async function sendRound(
  letters: readonly Letter[],
  staleAt: Date,
  tools: SendTools,
): Promise<Round> {
  const round: Round = { sentTo: [], busy: [], goneIds: [], refused: 0 };
  for (let from = 0; from < letters.length; from += AT_ONCE) {
    const keepSeconds = Math.floor(
      (staleAt.getTime() - tools.now().getTime()) / 1000,
    );
    if (keepSeconds <= 0) break;
    await Promise.all(
      letters.slice(from, from + AT_ONCE).map(async (letter) => {
        const { phone, message } = letter;
        const result = await tools.send(phone, message, keepSeconds);
        if (result === "sent") round.sentTo.push(phone.accountId);
        if (result === "busy") round.busy.push(letter);
        if (result === "gone") round.goneIds.push(phone.id);
        if (result === "refused") round.refused += 1;
      }),
    );
  }
  return round;
}

/** Who got the message on a phone, and who on none as all were busy. */
interface Delivered {
  sentTo: Set<string>;
  missed: string[];
}

async function deliver(
  db: Database,
  letters: readonly Letter[],
  staleAt: Date,
  tools: SendTools,
): Promise<Delivered> {
  const sentTo = new Set<string>();
  let left = letters;
  let refused = 0;
  for (const waitFirst of [0, ...RETRY_WAITS_MS]) {
    if (left.length === 0) break;
    if (waitFirst > 0) await tools.wait(waitFirst);
    const round = await sendRound(left, staleAt, tools);
    await forgetPhones(db, round.goneIds);
    for (const accountId of round.sentTo) sentTo.add(accountId);
    refused += round.refused;
    left = round.busy;
  }
  const lost = refused + left.length;
  if (lost > 0) console.error(`${lost} notifications were not sent.`);
  const busy = new Set(left.map(({ phone }) => phone.accountId));
  return { sentTo, missed: [...busy].filter((id) => !sentTo.has(id)) };
}

/** Sends to these people, and notes those to be tried again later. */
async function sendBatch(
  db: Database,
  { kind, messagesFor }: ScheduledKind,
  { day, staleAt }: Due,
  receivers: readonly Receiver[],
  tools: SendTools,
): Promise<Delivered> {
  // Read before the claim: when it fails, the next minute tries again.
  const messages = await messagesFor(db, receivers, day);
  const claimed = await claim(db, kind, day, receivers);
  const phones = await readPhonesOf(
    db,
    claimed.filter((accountId) => messages.has(accountId)),
  );
  const letters: Letter[] = [];
  for (const phone of phones) {
    const message = messages.get(phone.accountId);
    if (message) letters.push({ phone, message });
  }
  const delivered = await deliver(db, letters, staleAt, tools);
  await release(db, kind, day, delivered.missed);
  return delivered;
}

/** Clears what was noted too long ago to be of use. */
export async function clearOldSends(db: Database, now: Date): Promise<void> {
  const oldest = daysAfter(campusDay(now), -KEPT_DAYS);
  await db.delete(notificationSends).where(lt(notificationSends.day, oldest));
}

/**
 * Sends every kind whose hour has come to those who did not get it yet.
 * Nobody gets one twice: each is noted before it is sent. Should the app
 * stop in between, a few get none, which is chosen over getting two. Who
 * was missed because the services were busy is tried again the next time
 * this runs, and so is everyone else once a whole batch was missed.
 */
export async function sendDue(
  db: Database,
  kinds: readonly ScheduledKind[],
  tools: SendTools,
): Promise<void> {
  for (const scheduled of kinds) {
    const putOff: string[] = [];
    for (;;) {
      const due = dueAt(scheduled.sendTime, tools.now());
      if (due === null) break;
      const receivers = await readWaiting(db, scheduled.kind, due.day, putOff);
      if (receivers.length === 0) break;
      const done = await sendBatch(db, scheduled, due, receivers, tools);
      if (done.missed.length > 0 && done.sentTo.size === 0) break;
      putOff.push(...done.missed);
    }
  }
}
