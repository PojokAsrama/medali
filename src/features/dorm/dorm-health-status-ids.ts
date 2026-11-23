/*
 * The fixed facts of "Status", where a sick dorm resident is cared for
 * now. Read by the screen parts in the browser and by the table
 * definitions, so nothing here may take from the database code.
 */

/**
 * Sembuh, Rawat Mandiri, Isolasi Asrama, Isolasi Poliklinik, Rawat Inap
 * Puskesmas and Rawat Inap Rumah Sakit, in the order they are offered.
 */
export const DORM_HEALTH_STATUSES = [
  "recovered",
  "self_care",
  "dorm_isolation",
  "clinic_isolation",
  "health_centre_inpatient",
  "hospital_inpatient",
] as const;

export type DormHealthStatus = (typeof DORM_HEALTH_STATUSES)[number];

export const DORM_HEALTH_STATUS_WORDS: Record<DormHealthStatus, string> = {
  recovered: "Sembuh",
  self_care: "Rawat Mandiri",
  dorm_isolation: "Isolasi Asrama",
  clinic_isolation: "Isolasi Poliklinik",
  health_centre_inpatient: "Rawat Inap Puskesmas",
  hospital_inpatient: "Rawat Inap Rumah Sakit",
};

/** What a resident with no status yet shows. */
export const NO_DORM_HEALTH_STATUS = "Belum diisi";

export function isDormHealthStatus(sent: string): sent is DormHealthStatus {
  return (DORM_HEALTH_STATUSES as readonly string[]).includes(sent);
}
