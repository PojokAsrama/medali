/**
 * Who a poster is for: the students of these angkatan and these study
 * programs, both at once. An empty list leaves out no one, so two empty
 * lists are every student.
 */
export interface PosterAudience {
  cohortYears: number[];
  studyProgramIds: number[];
}
