/*
 * "Skrining Kondisimu (SRQ-20)" of a counselling registration. Read by the
 * screen parts in the browser and by the table definitions, so nothing
 * here may take from the database code.
 */

/** The intro text above the questions. */
export const SRQ_INTRO =
  "Untuk lebih mengerti kondisi kesehatan Anda, terdapat 20 pertanyaan yang harus diisi, yang berhubungan dengan keluhan atau masalah tertentu yang mungkin dirasakan mengganggu Anda selama 30 hari terakhir. Jika keluhan / masalah yang ditanyakan sesuai dengan keadaan Anda, maka isikan YA, sedangkan jika keluhan / masalah tersebut tidak dialami atau tidak sesuai dengan keadaan Anda maka isikan TIDAK. Skrining ini dilakukan untuk mengetahui kondisi Anda sebelum konseling, bersifat RAHASIA dan hanya akan digunakan untuk kepentingan Konseling dan Coaching, PKN STAN.";

/** The 20 questions, in their order. */
export const SRQ_QUESTIONS = [
  "Apakah Anda sering menderita sakit kepala?",
  "Apakah Anda tidak nafsu makan?",
  "Apakah Anda sulit tidur?",
  "Apakah Anda mudah takut?",
  "Apakah Anda merasa tegang, cemas atau khawatir?",
  "Apakah tangan Anda gemetar?",
  "Apakah pencernaan Anda terganggu / buruk?",
  "Apakah Anda sulit untuk berpikir jernih?",
  "Apakah Anda merasa tidak bahagia?",
  "Apakah Anda menangis lebih sering?",
  "Apakah Anda merasa sulit untuk menikmati kegiatan sehari-hari?",
  "Apakah Anda sulit untuk mengambil keputusan?",
  "Apakah pekerjaan Anda sehari-hari terganggu?",
  "Apakah Anda tidak mampu melakukan hal-hal yang bermanfaat dalam hidup?",
  "Apakah Anda kehilangan minat pada berbagai hal?",
  "Apakah Anda merasa tidak berharga?",
  "Apakah Anda mempunyai pikiran untuk mengakhiri hidup?",
  "Apakah Anda merasa lelah sepanjang waktu?",
  "Apakah Anda mengalami rasa tidak enak di perut?",
  "Apakah Anda mudah lelah?",
] as const;

export const SRQ_COUNT = SRQ_QUESTIONS.length;

/** Where "mengakhiri hidup", question 17, sits in the list. */
const ENDING_LIFE_INDEX = 16;

/** How a kept answer is written: one letter for each question, in order. */
export const SRQ_YES = "Y";
export const SRQ_NO = "N";

/** The longest "Keterangan lebih lanjut yang ingin disampaikan", in words. */
export const SRQ_NOTE_WORDS_MAX = 500;

/** The longest Keterangan in characters, so one endless "word" is refused. */
export const SRQ_NOTE_CHARS_MAX = 6000;

export const SRQ_HEADING = "Skrining Kondisimu (SRQ-20)";

export const SRQ_NOTE_LABEL = "Keterangan lebih lanjut yang ingin disampaikan";

/** The red label of "Skrining Awal". */
export const ENDING_LIFE_LABEL = "Ada pikiran mengakhiri hidup";

/** A student's screening as "Buka" shows it to Konselor. */
export interface SrqScreeningView {
  /** Each answer in order: true for Ya, false for Tidak. */
  answers: boolean[];
  /** "Keterangan lebih lanjut yang ingin disampaikan". */
  note: string;
}

/** Each kept answer as Ya (true) or Tidak (false), in order. */
export function srqAnswersOf(kept: string): boolean[] {
  return [...kept].map((letter) => letter === SRQ_YES);
}

/** "Skor SRQ-20": how many questions were answered Ya. */
export function srqScore(kept: string): number {
  return srqAnswersOf(kept).filter((yes) => yes).length;
}

/** Whether question 17, about ending one's life, was answered Ya. */
export function thinksOfEndingLife(kept: string): boolean {
  return srqAnswersOf(kept)[ENDING_LIFE_INDEX] === true;
}

/** The name a form sends the answer of a question by, from its place. */
export function srqAnswerName(index: number): string {
  return `srq${index + 1}`;
}

/** How many words a text holds, counted between spaces. */
export function wordCount(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return trimmed.split(/\s+/).length;
}
