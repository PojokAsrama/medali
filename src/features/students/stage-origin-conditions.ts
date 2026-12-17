import { and, eq, isNull, ne, type SQL } from "drizzle-orm";
import { students } from "@/db/schema";
import { NO_AGENCY } from "./student-list-address";

/** Only Aktif and Cuti students are in a tahap. */
export const HAS_STAGE = ne(students.status, "inactive");

/** The students of a Tahapan: those whose own Tahapan it is. */
export function inStage(stageNo: number | null): SQL | undefined {
  if (stageNo === null) return undefined;
  return and(HAS_STAGE, eq(students.stage, stageNo));
}

export function fromProvince(province: string | null): SQL | undefined {
  return province === null ? undefined : eq(students.province, province);
}

export function fromAgency(agency: string | null): SQL | undefined {
  if (agency === null) return undefined;
  if (agency === NO_AGENCY) return isNull(students.originAgency);
  return eq(students.originAgency, agency);
}
