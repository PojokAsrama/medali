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

/** What a regrouping is called, such as "Perombakan ke-1". */
export function roundTitle(round: number): string {
  return `Perombakan ke-${round}`;
}

/** What "Tetapkan" of a regrouping asks before the students move. */
export function fixRegroupingQuestion(size: FixSize, round: number): string {
  const students = size.students.toLocaleString("id-ID");
  return `Tetapkan ${roundTitle(round)} tahap ${stageName(size.stage)}? ${students} mahasiswa pindah ke ${size.groups} kelompok baru dan pengasuhnya hari ini juga. Pengasuh lama tetap bisa melengkapi daftar hadirnya.`;
}

/** What "Batalkan perombakan" asks before the students go back. */
export function cancelRegroupingQuestion({
  stage,
  round,
}: {
  stage: number;
  round: number;
}): string {
  return `Batalkan ${roundTitle(round)} tahap ${stageName(stage)}? Mahasiswa kembali ke kelompok dan pengasuh lamanya, dan yang tadinya belum punya kelompok kembali belum punya kelompok. Daftar hadir yang sudah diisi pengasuh baru tetap tersimpan, dan susunan kelompok barunya menjadi draf lagi.`;
}

/**
 * What "Batalkan penetapan" asks before the groups are ended, and whether
 * that empties the draft of a regrouping of them.
 */
export function cancelQuestion(
  stage: number,
  emptiesRegrouping = false,
): string {
  const question = `Batalkan penetapan tahap ${stageName(stage)}? Mahasiswa tahap ini kembali belum punya kelompok pengasuhan dan tidak lagi terlihat oleh pengasuhnya. Susunan kelompok dan pilihan pengasuh tetap tersimpan sebagai draf.`;
  if (!emptiesRegrouping) return question;
  return `${question} Draf perombakan kelompok-kelompok ini ikut dikosongkan dan harus dibentuk lagi.`;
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
