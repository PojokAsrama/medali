"use server";

import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { isUuid } from "@/db/is-uuid";
import { COMMANDER_FLOORS, commanderDormOf } from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { NO_REPORT, readFloorReport } from "./read-floor-report";

/**
 * The signed-in account when its role may fill some floor; any other is
 * refused. Which floor it may report is decided by the read.
 */
async function reporter(): Promise<Account> {
  const account = await currentAccount();
  const mayReport =
    account &&
    (may(account.roles, "fill_any_floor") ||
      may(account.roles, "fill_floor_attendance"));
  if (!account || !mayReport) forbidden();
  return account;
}

/** "Laporan" of a floor: its text, from what is saved. */
export async function floorReportAction(
  activityId: string,
  dorm: string,
  floor: number,
): Promise<Parsed<string>> {
  const account = await reporter();
  const known = commanderDormOf(dorm);
  const isFloor = COMMANDER_FLOORS.some((each) => each === floor);
  if (!isUuid(activityId) || known === null || !isFloor) {
    return { ok: false, error: NO_REPORT };
  }
  const where = { dorm: known, floor };
  return readFloorReport(database(), account, activityId, where);
}
