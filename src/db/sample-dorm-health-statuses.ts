import type { DormHealthStatus } from "@/features/dorm/dorm-health-status-ids";

/*
 * Made-up dorm health statuses only, for made-up dorm residents.
 */

/** A sample status of one sample dorm resident. */
export interface SampleDormHealthStatus {
  /**
   * Which resident it is of, by place in the same list of residents the
   * sample dorm health notes use: two of the sample Pengasuh's mentees
   * first, then the residents outside that Pengasuh's groups, by name.
   */
  resident: number;
  /** How many days before today it was set. */
  daysAgo: number;
  status: DormHealthStatus;
  /** Who set it: the sample Pengelola Asrama, BAM - Kesehatan or Kepala Unit. */
  savedAs: "dorm_manager" | "bam_health" | "head_of_unit";
}

/**
 * Four residents with a health note, one a mentee of the sample
 * Pengasuh, one Sembuh, so the list shows it stays; the other listed
 * residents have none yet and show "Belum diisi".
 */
export const SAMPLE_DORM_HEALTH_STATUSES: SampleDormHealthStatus[] = [
  { resident: 0, daysAgo: 3, status: "self_care", savedAs: "bam_health" },
  {
    resident: 1,
    daysAgo: 5,
    status: "dorm_isolation",
    savedAs: "dorm_manager",
  },
  { resident: 2, daysAgo: 8, status: "recovered", savedAs: "head_of_unit" },
  {
    resident: 3,
    daysAgo: 1,
    status: "clinic_isolation",
    savedAs: "bam_health",
  },
];
