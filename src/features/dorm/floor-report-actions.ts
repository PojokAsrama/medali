"use server";

import { forbidden } from "next/navigation";
import { may, mayWhereFloorIsOpen } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { isUuid } from "@/db/is-uuid";
import { COMMANDER_FLOORS, commanderDormOf } from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import {
  NO_REPORT,
  readFloorReport,
  readRecapReport,
} from "./read-floor-report";

/** The signed-in account when its role may fill any floor; any other is refused. */
async function anyFloorReporter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_any_floor")) forbidden();
  return account;
}

/** The signed-in account when its role may fill its own floor; any other is refused. */
async function commanderReporter(): Promise<Account> {
  const account = await currentAccount();
  if (
    !account ||
    !mayWhereFloorIsOpen(account.roles, "fill_floor_attendance")
  ) {
    forbidden();
  }
  return account;
}

/** The signed-in account when its role may report every floor; any other is refused. */
async function recapReporter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "report_all_floors")) forbidden();
  return account;
}

async function reportAs(
  account: Account,
  activityId: string,
  dorm: string,
  floor: number,
): Promise<Parsed<string>> {
  const known = commanderDormOf(dorm);
  const isFloor = COMMANDER_FLOORS.some((each) => each === floor);
  if (!isUuid(activityId) || known === null || !isFloor) {
    return { ok: false, error: NO_REPORT };
  }
  const where = { dorm: known, floor };
  return readFloorReport(database(), account, activityId, where);
}

/** "Laporan" of a floor in "Penghitungan kehadiran": its text, from what is saved. */
export async function anyFloorReportAction(
  activityId: string,
  dorm: string,
  floor: number,
): Promise<Parsed<string>> {
  const account = await anyFloorReporter();
  return reportAs(account, activityId, dorm, floor);
}

/** "Laporan" of a commander's own floor. */
export async function commanderReportAction(
  activityId: string,
  dorm: string,
  floor: number,
): Promise<Parsed<string>> {
  const account = await commanderReporter();
  return reportAs(account, activityId, dorm, floor);
}

/** "Laporan akumulasi": the text of every floor the account may report. */
export async function floorRecapAction(
  activityId: string,
): Promise<Parsed<string>> {
  const account = await recapReporter();
  if (!isUuid(activityId)) return { ok: false, error: NO_REPORT };
  return readRecapReport(database(), account, activityId);
}
