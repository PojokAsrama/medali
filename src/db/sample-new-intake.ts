import { sampleFirstYears } from "./sample-dorms";
import {
  type SampleStudent,
  sampleBirthDate,
  sampleBirthPlace,
  sampleReligion,
} from "./sample-students";

/*
 * Made-up people only.
 */

/**
 * The program studi whose students of the first year are the sample new
 * angkatan: they have no kelompok pengasuhan yet, so that Penetapan
 * angkatan baru has groups to form.
 */
export const SAMPLE_NEW_INTAKE_PROGRAMS = ["D3 Pajak", "D3 Akuntansi"];

function isNewIntake(student: SampleStudent): boolean {
  return SAMPLE_NEW_INTAKE_PROGRAMS.includes(student.studyProgram);
}

/** The students of a first year who wait for their kelompok pengasuhan. */
export function sampleNewIntake(cohortYear: number): SampleStudent[] {
  return sampleFirstYears(cohortYear).filter(isNewIntake);
}

/** The other students of a first year, who are in a group already. */
export function sampleGroupedFirstYears(cohortYear: number): SampleStudent[] {
  return sampleFirstYears(cohortYear).filter(
    (student) => !isNewIntake(student),
  );
}

/** Made-up students of the older angkatan, 4 in D3 Pajak and 2 in D3 Akuntansi. */
const SENIOR_NAMES: [string, SampleStudent["sex"]][] = [
  ["Gita Saragih", "female"],
  ["Irfan Lubis", "male"],
  ["Kirana Siregar", "female"],
  ["Rangga Purba", "male"],
  ["Sekar Tambunan", "female"],
  ["Yoga Ginting", "male"],
];
const SENIOR_PROGRAMS = [
  "D3 Pajak",
  "D3 Pajak",
  "D3 Pajak",
  "D3 Pajak",
  "D3 Akuntansi",
  "D3 Akuntansi",
];
const SENIOR_FIRST_NUMBER = 2001;
/** The angkatan before the running one that have students waiting. */
const SENIOR_YEARS_BACK = [1, 2, 3];

function waitingSenior(
  place: number,
  cohortYear: number,
  yearOfStudy: number,
): SampleStudent {
  const [name, sex] = SENIOR_NAMES[place] ?? ["Gita Saragih", "female"];
  return {
    nim: `9900${String(cohortYear).slice(2)}${SENIOR_FIRST_NUMBER + place}`,
    name,
    studyProgram: SENIOR_PROGRAMS[place] ?? "D3 Pajak",
    entryPath: "regular",
    sex,
    religion: sampleReligion(place),
    birthDate: sampleBirthDate(place, cohortYear),
    birthPlace: sampleBirthPlace(place),
    cohortYear,
    className: `${yearOfStudy}-01`,
    province: "Jawa Tengah",
  };
}

/**
 * A few students of each of the three angkatan before the running one
 * who have no kelompok pengasuhan, so that every Tahapan of Penetapan
 * angkatan baru has students waiting in the running period.
 */
export function sampleWaitingSeniors(
  runningStartYear: number,
): SampleStudent[] {
  return SENIOR_YEARS_BACK.flatMap((back) =>
    SENIOR_NAMES.map((_, place) =>
      waitingSenior(place, runningStartYear - back, back + 1),
    ),
  );
}
