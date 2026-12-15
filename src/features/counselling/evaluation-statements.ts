/*
 * "Evaluasi Penyelenggaraan Konseling" a student fills in for a session.
 * Read by the screen parts in the browser and by the table definitions,
 * so nothing here may take from the database code.
 */

export const EVALUATION_TITLE = "Evaluasi Penyelenggaraan Konseling";

/**
 * The nine statements, in the order the student rates them. They are
 * fixed: changing one changes what earlier answers were given to.
 */
export const EVALUATION_STATEMENTS = [
  "Layanan telah dipublikasikan dengan baik",
  "Prosedur untuk mendapatkan layanan jelas dan mudah diakses",
  "Waktu layanan yang diberikan cukup",
  "Konselor sigap dalam mengakomodasi kebutuhan",
  "Konselor mampu berkomunikasi dengan jelas",
  "Konselor berusaha menjawab dan menjelaskan ketika proses konseling berlangsung",
  "Saya merasa terbantu dengan adanya konseling di PKN STAN",
  "Saya merasa puas dengan layanan konseling yang diberikan",
  "Saya merasa nyaman melakukan layanan konseling dengan konselor di PKN STAN",
] as const;

/** What each score of a statement means, from 1 to 5. */
export const EVALUATION_SCALE = [
  "Sangat tidak setuju",
  "Tidak setuju",
  "Netral",
  "Setuju",
  "Sangat setuju",
] as const;

/** The lowest and the highest score of a statement. */
export const EVALUATION_LOWEST = 1;
export const EVALUATION_HIGHEST = EVALUATION_SCALE.length;

/** How many words "Saran/Masukan" may hold. */
export const EVALUATION_SUGGESTION_WORDS_MAX = 500;

/**
 * How many characters "Saran/Masukan" may hold, so one endless word
 * cannot be kept: room for 500 long words.
 */
export const EVALUATION_SUGGESTION_CHARS_MAX = 6000;

/**
 * How many evaluations a semester needs before its recap shows, so no
 * answer can be traced to one student.
 */
export const EVALUATIONS_SHOWN_FROM = 3;
