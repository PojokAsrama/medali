import { firstParam, type SearchParams } from "@/ui/search-params";
import {
  DASHBOARD_DORM_CHOICES,
  type DashboardDormChoice,
  START_DORM_CHOICE,
} from "./dashboard-dorms";

export const DASHBOARD_ADDRESS = "/asrama/dash";

/**
 * The Asrama choice an address holds. Nothing in an address is trusted:
 * no choice, or one that does not exist, is the start choice.
 */
export function dormChoiceOf(params: SearchParams): DashboardDormChoice {
  const sent = firstParam(params.asrama);
  return (
    DASHBOARD_DORM_CHOICES.find((choice) => choice === sent) ??
    START_DORM_CHOICE
  );
}

/**
 * The address of Dashboard asrama with an Asrama choice, on a page of
 * Kehadiran kegiatan. The start choice and the first page are left out.
 */
export function dashboardAddress(
  page: number,
  dorm: DashboardDormChoice,
): string {
  const params = new URLSearchParams();
  if (dorm !== START_DORM_CHOICE) params.set("asrama", dorm);
  if (page > 1) params.set("hal", String(page));
  const text = params.toString();
  return text === "" ? DASHBOARD_ADDRESS : `${DASHBOARD_ADDRESS}?${text}`;
}
