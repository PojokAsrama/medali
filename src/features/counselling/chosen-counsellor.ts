import { eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { accounts, counsellingSchedules } from "@/db/schema";

/** The Konselor a student picked, joined by `chosenCounsellorId`. */
export const chosenCounsellor = alias(accounts, "chosen_counsellor");

export const OF_CHOSEN = eq(
  chosenCounsellor.id,
  counsellingSchedules.chosenCounsellorId,
);

/**
 * Whether the Konselor picked still holds the role Konselor and is not
 * removed. A request whose Konselor does not is treated as free, so it
 * is never left without anyone to answer it.
 */
export const CHOSEN_HOLDS_ROLE = sql<boolean>`(${chosenCounsellor.deletedAt} is null and exists (
  select 1 from account_roles
  where account_roles.account_id = ${counsellingSchedules.chosenCounsellorId}
    and account_roles.role = 'counsellor'
))`;
