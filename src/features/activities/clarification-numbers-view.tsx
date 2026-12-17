import { shownDay } from "@/ui/day";
import { NumberCard, NumberCards } from "@/ui/number-cards";
import type { ClarificationCounts } from "./clarification-counts";

/**
 * The four numbers above the clarification cards, the last the last day
 * of the running semester, or a dash while none runs.
 */
export function ClarificationNumbersView({
  counts,
  semesterEndsOn,
}: {
  counts: ClarificationCounts;
  semesterEndsOn: string | null;
}) {
  return (
    <NumberCards>
      <NumberCard
        label="Menunggu verifikasi"
        amount={counts.submitted}
        note="klarifikasi"
      />
      <NumberCard
        label="Diterima"
        amount={counts.accepted}
        note="klarifikasi"
      />
      <NumberCard label="Ditolak" amount={counts.rejected} note="klarifikasi" />
      <NumberCard
        label="Batas pengajuan"
        amount={semesterEndsOn === null ? "-" : shownDay(semesterEndsOn)}
        note="akhir semester berjalan"
      />
    </NumberCards>
  );
}
