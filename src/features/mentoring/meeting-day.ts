import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { shownDay } from "@/ui/day";
import type { OldGroupTerms } from "./old-attendance-groups";

type PeriodDays = Pick<AcademicPeriod, "startsOn" | "endsOn">;

/**
 * The last day "Tanggal" takes: today, or the period's last day or the
 * day a "Kelompok lama" was formed anew if that is earlier.
 */
export function lastMeetingDay(
  period: PeriodDays,
  today: string,
  old: Pick<OldGroupTerms, "regroupedOn"> | null = null,
): string {
  const last = today < period.endsOn ? today : period.endsOn;
  return old !== null && old.regroupedOn < last ? old.regroupedOn : last;
}

/**
 * Why a "Kelompok lama" does not take this list, or null when it does:
 * the meetings after its last one are with the new mentor, and it met no
 * more after the day of the regrouping.
 */
export function oldGroupFault(
  meeting: { number: number; heldOn: string },
  old: OldGroupTerms,
): string | null {
  if (meeting.number > old.lastMeeting) {
    return `Pertemuan ${meeting.number} dilanjutkan oleh pengasuh baru, sehingga tidak diisi di kelompok lama ini.`;
  }
  if (meeting.heldOn > old.regroupedOn) {
    return `Tanggal tidak boleh setelah ${shownDay(old.regroupedOn)}, hari kelompok ini dirombak.`;
  }
  return null;
}

/**
 * Why a meeting cannot have been held on a day, or null when it can: a
 * meeting is held on a day of the running period, today at the latest.
 */
export function meetingDayFault(
  heldOn: string,
  period: PeriodDays,
  today: string,
): string | null {
  if (heldOn > today) {
    return "Tanggal tidak boleh setelah hari ini. Pilih hari ini atau tanggal sebelumnya.";
  }
  const isInPeriod = heldOn >= period.startsOn && heldOn <= period.endsOn;
  if (!isInPeriod) {
    return `Tanggal harus dalam semester berjalan, ${shownDay(period.startsOn)} sampai ${shownDay(period.endsOn)}.`;
  }
  return null;
}
