import { stageName } from "@/academic-periods/stages";
import { shownDay } from "@/ui/day";

/** What "Tetapkan" is about to do, in numbers. */
export interface FixSize {
  /** The Tahapan: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  groups: number;
  students: number;
}

/** What "Tetapkan" asks before the groups take effect. */
export function fixQuestion(size: FixSize, effectiveOn: string): string {
  const students = size.students.toLocaleString("id-ID");
  return `Tetapkan ${size.groups} kelompok pengasuhan tahap ${stageName(size.stage)}? Seluruh ${students} mahasiswa masuk ke kelompok dan pengasuhnya mulai ${shownDay(effectiveOn)}.`;
}

/** What "Batalkan penetapan" asks before the groups are ended. */
export function cancelQuestion(stage: number): string {
  return `Batalkan penetapan tahap ${stageName(stage)}? Mahasiswa tahap ini kembali belum punya kelompok pengasuhan dan tidak lagi terlihat oleh pengasuhnya. Susunan kelompok dan pilihan pengasuh tetap tersimpan sebagai draf.`;
}

/** What stands under the heading of a fixed Tahapan. */
export function fixedWords(fixed: {
  decreeNumber: string | null;
  effectiveOn: string | null;
  savedBy: string;
}): string {
  const words = [fixed.decreeNumber ?? "-"];
  if (fixed.effectiveOn !== null) {
    words.push(`berlaku ${shownDay(fixed.effectiveOn)}`);
  }
  words.push(`ditetapkan ${fixed.savedBy}`);
  return words.join(" · ");
}
