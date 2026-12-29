/**
 * What an app outside MEDALI may read. It is no person and has no
 * account, so it is no role either. Anything not here is refused.
 */
export const OUTSIDE_READS = [
  "read_approved_dorm_leave",
  "read_dorm_health_status",
] as const;

export type OutsideRead = (typeof OUTSIDE_READS)[number];

export const OUTSIDE_READ_TITLES: Record<OutsideRead, string> = {
  read_approved_dorm_leave:
    "Izin asrama yang sudah disetujui: NIM, jenis, waktu, dan status, tanpa keperluan",
  read_dorm_health_status:
    "Status sakit penghuni asrama: NIM, status perawatan, dan sejak kapan, tanpa catatan kesehatan",
};

export const OUTSIDE_READER_IDS = ["bam_web"] as const;

export type OutsideReaderId = (typeof OUTSIDE_READER_IDS)[number];

interface OutsideReader {
  title: string;
  reads: readonly OutsideRead[];
}

export const OUTSIDE_READERS: Record<OutsideReaderId, OutsideReader> = {
  bam_web: {
    title: "Web BAM",
    reads: ["read_approved_dorm_leave", "read_dorm_health_status"],
  },
};

export function mayRead(
  reads: readonly OutsideRead[],
  read: OutsideRead,
): boolean {
  return reads.includes(read);
}
