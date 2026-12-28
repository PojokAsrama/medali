import type { CareRoom } from "@/features/dorm/care-room-ids";
import type { DormHealthStatus } from "@/features/dorm/dorm-health-status-ids";

/*
 * Made-up dorm health statuses only, for made-up dorm residents.
 */

/** Rooms with made-up names: the real ones are entered in the app only. */
export const SAMPLE_CARE_ROOMS = [
  { name: "Ruang Contoh A", kind: "isolation" },
  { name: "Ruang Contoh B", kind: "accessible" },
  { name: "Ruang Contoh C", kind: "accessible" },
] as const satisfies readonly Omit<CareRoom, "id">[];

type SampleRoomName = (typeof SAMPLE_CARE_ROOMS)[number]["name"];

/** Where a sample resident was cared for before the status they have now. */
interface SampleEarlierPlace {
  daysAgo: number;
  status: DormHealthStatus;
  room?: SampleRoomName;
}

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
  /** The room, for Isolasi Asrama. */
  room?: SampleRoomName;
  /** What stood before it, the oldest first. */
  earlier?: SampleEarlierPlace[];
  /** Who set it: the sample Pengelola Asrama, BAM - Kesehatan or Kepala Unit. */
  savedAs: "dorm_manager" | "bam_health" | "head_of_unit";
}

/**
 * Four residents with a health note, one a mentee of the sample
 * Pengasuh, one Sembuh after a hospital and a difabel room, so the list
 * and "Riwayat perawatan" show both; the other listed residents have none
 * yet and show "Belum diisi".
 */
export const SAMPLE_DORM_HEALTH_STATUSES: SampleDormHealthStatus[] = [
  { resident: 0, daysAgo: 3, status: "self_care", savedAs: "bam_health" },
  {
    resident: 1,
    daysAgo: 5,
    status: "dorm_isolation",
    room: "Ruang Contoh A",
    savedAs: "dorm_manager",
  },
  {
    resident: 2,
    daysAgo: 8,
    status: "recovered",
    earlier: [
      { daysAgo: 16, status: "hospital_inpatient" },
      { daysAgo: 13, status: "dorm_isolation", room: "Ruang Contoh B" },
    ],
    savedAs: "head_of_unit",
  },
  {
    resident: 3,
    daysAgo: 1,
    status: "clinic_isolation",
    savedAs: "bam_health",
  },
];
