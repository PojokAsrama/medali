import {
  DORM_HEALTH_STATUS_WORDS,
  type DormHealthStatus,
} from "./dorm-health-status-ids";

/*
 * What a change of a dorm health status answers, in the words the screen
 * shows. Read by the screen parts in the browser, so nothing here may
 * take from the database code.
 */

export const NOT_ALLOWED_TO_CHANGE_STATUS = {
  ok: false,
  error:
    "Anda tidak berhak mengubah status. Status diubah oleh Pengelola Asrama, Kepala Unit, dan BAM - Kesehatan.",
} as const;

export const NOT_A_DORM_HEALTH_STATUS = {
  ok: false,
  error:
    "Pilih status Sembuh, Rawat Mandiri, Isolasi Asrama, Isolasi Poliklinik, Rawat Inap Puskesmas, atau Rawat Inap Rumah Sakit.",
} as const;

export const NOT_IN_DORM_HEALTH_LIST = {
  ok: false,
  error:
    "Mahasiswa ini tidak ada di daftar mahasiswa asrama yang sakit. Muat ulang halaman.",
} as const;

/** What a kept change says: whose status and what it is now. */
export function dormStatusChangedMessage(
  name: string,
  status: DormHealthStatus,
): string {
  return `Status ${name}: ${DORM_HEALTH_STATUS_WORDS[status]}.`;
}
