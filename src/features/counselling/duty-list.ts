import { and, asc, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { accountRoles, accounts, counsellorDuties } from "@/db/schema";
import { inDayOrder, isDutyDay } from "./duty-days";
import type { DutyChoice, DutyList } from "./duty-view";

const changer = alias(accounts, "changer");

/** A name with its title after a comma, as the lists show it. */
export function withTitle(name: string, title: string | null): string {
  return title ? `${name}, ${title}` : name;
}

/**
 * "Konselor yang bertugas": every account that holds the role Konselor
 * now, by name, with its days on duty and who changed them last. An
 * account that was never set, or lost the role and got it back, shows
 * the days kept for it. Null, with nothing read, for an account without
 * the right to read it.
 */
export async function readDutyList(
  db: Database,
  actor: AccountForAccess,
): Promise<DutyList | null> {
  if (!may(actor.roles, "view_counsellor_duty")) return null;
  const found = await db
    .select({
      accountId: accounts.id,
      name: accounts.name,
      title: accounts.title,
      days: counsellorDuties.days,
      changerName: changer.name,
      changerTitle: changer.title,
      changedAt: counsellorDuties.changedAt,
    })
    .from(accountRoles)
    .innerJoin(accounts, eq(accounts.id, accountRoles.accountId))
    .leftJoin(counsellorDuties, eq(counsellorDuties.accountId, accounts.id))
    .leftJoin(changer, eq(changer.id, counsellorDuties.changedBy))
    .where(and(eq(accountRoles.role, "counsellor"), isNull(accounts.deletedAt)))
    .orderBy(asc(accounts.name), asc(accounts.id));
  return {
    maySet: may(actor.roles, "set_counsellor_duty"),
    rows: found.map((row) => ({
      accountId: row.accountId,
      name: withTitle(row.name, row.title),
      days: inDayOrder((row.days ?? []).filter(isDutyDay)),
      changedBy:
        row.changerName === null
          ? null
          : withTitle(row.changerName, row.changerTitle),
      changedAt: row.changedAt,
    })),
  };
}

/**
 * The Konselor a student may pick on "Daftar konseling sukarela": every
 * account that holds the role Konselor now and is on duty on at least
 * one weekday, by name, with those days. Nothing else of the account is
 * read. None for an account that may not register.
 */
export async function readDutyChoices(
  db: Database,
  actor: AccountForAccess,
): Promise<DutyChoice[]> {
  if (!may(actor.roles, "register_own_counselling")) return [];
  const found = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      title: accounts.title,
      days: counsellorDuties.days,
    })
    .from(accountRoles)
    .innerJoin(accounts, eq(accounts.id, accountRoles.accountId))
    .innerJoin(counsellorDuties, eq(counsellorDuties.accountId, accounts.id))
    .where(and(eq(accountRoles.role, "counsellor"), isNull(accounts.deletedAt)))
    .orderBy(asc(accounts.name), asc(accounts.id));
  return found
    .map((row) => ({
      id: row.id,
      name: withTitle(row.name, row.title),
      days: inDayOrder(row.days.filter(isDutyDay)),
    }))
    .filter((choice) => choice.days.length > 0);
}
