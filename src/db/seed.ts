import { campusDay } from "@/academic-periods/campus-day";
import { semesterInStageOf } from "@/academic-periods/entered-semester";
import { levelOf } from "@/academic-periods/stages";
import { studentSemester } from "@/academic-periods/student-semester";
import { addStudent, addStudents } from "@/features/students/add-student";
import type { Database } from "./connect";
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_PPKS_ACTIVITIES,
  SAMPLE_SPECIAL_ACTIVITIES,
  SAMPLE_STUDENTS,
  type SampleAccount,
  type SamplePeriod,
  samplePeriods,
} from "./sample-data";
import { sampleFirstYears } from "./sample-dorms";
import {
  sampleGroupedFirstYears,
  sampleWaitingSeniors,
} from "./sample-new-intake";
import {
  academicPeriodChanges,
  academicPeriods,
  accountRoles,
  accounts,
  ppksActivities,
  roleChanges,
  studyPrograms,
} from "./schema";
import { addSampleActivityAttendances } from "./seed-activity-attendances";
import { addSampleClarifications } from "./seed-activity-clarifications";
import {
  addSampleActivitySchedules,
  addSampleExtraSchedules,
} from "./seed-activity-schedules";
import { addSampleAnnouncements } from "./seed-announcements";
import { addSampleCharacterAssessments } from "./seed-character-assessments";
import { addSampleCoachingStatuses } from "./seed-coaching-statuses";
import { addSampleCounsellingCases } from "./seed-counselling-cases";
import { addSampleCounsellingConsents } from "./seed-counselling-consents";
import { addSampleCounsellingSchedules } from "./seed-counselling-schedules";
import { addSampleCounsellingSessions } from "./seed-counselling-sessions";
import { addSampleCounsellingSharings } from "./seed-counselling-sharings";
import { addSampleCounsellorDuties } from "./seed-counsellor-duties";
import { addSampleDisciplinePenalties } from "./seed-discipline-penalties";
import { addSampleDormActivities } from "./seed-dorm-activities";
import { addSampleDormClarifications } from "./seed-dorm-clarifications";
import { addSampleDormCleaning } from "./seed-dorm-cleaning";
import { addSampleDormCounts, addSampleFloorCounts } from "./seed-dorm-counts";
import { addSampleDormDamage } from "./seed-dorm-damage";
import { addSampleDormFollowUps } from "./seed-dorm-follow-ups";
import { addSampleDormHealthStatuses } from "./seed-dorm-health-statuses";
import { addSampleDormLeaves } from "./seed-dorm-leaves";
import { addSampleDormViolations } from "./seed-dorm-violations";
import { addSampleDormWarnings } from "./seed-dorm-warnings";
import { addSampleDorms } from "./seed-dorms";
import { addSampleFitnessScores } from "./seed-fitness-scores";
import { addSampleFloorSwitches } from "./seed-floor-switches";
import {
  addSampleDormHealthNotes,
  addSampleHealthNotes,
} from "./seed-health-notes";
import { addSampleKordums } from "./seed-kordums";
import { addSampleMentalHealthMarks } from "./seed-mental-health-marks";
import { addSampleMentalHealthScreenings } from "./seed-mental-health-screenings";
import { addSampleMentorEvaluations } from "./seed-mentor-evaluations";
import { addSampleMentorGroups } from "./seed-mentor-groups";
import { addSampleMentorReplacements } from "./seed-mentor-replacements";
import { addSampleMentoringMeetings } from "./seed-mentoring-meetings";
import { addSampleMentoringNotes } from "./seed-mentoring-notes";
import { addSampleMentoringScores } from "./seed-mentoring-scores";
import { addSampleRegrouping } from "./seed-regrouping";
import { addSampleSikuAdjustments } from "./seed-siku-adjustments";
import { addSampleSikuRequests } from "./seed-siku-requests";
import { addSampleSkpm } from "./seed-skpm";
import { addSampleSurveyAnswers } from "./seed-survey-answers";
import { addSampleSurveyPeriods } from "./seed-survey-periods";
import { addSampleViolationNotes } from "./seed-violation-notes";

const SAMPLE_EMAIL_DOMAIN = "contoh.pknstan.ac.id";

function sampleEmail(name: string): string {
  return `${name.toLowerCase().replaceAll(" ", ".")}@${SAMPLE_EMAIL_DOMAIN}`;
}

function sampleNip(place: number): string {
  return `19800101200501${String(1000 + place)}`;
}

async function addSampleAccount(
  db: Database,
  account: SampleAccount,
  place: number,
  programIds: Map<string, number>,
  by: string | null,
): Promise<string> {
  const [added] = await db
    .insert(accounts)
    .values({
      name: account.name,
      title: account.title,
      nip: sampleNip(place),
      email: sampleEmail(account.name),
      unit: account.unit,
      studyProgramId:
        account.studyProgram === undefined
          ? null
          : programId(programIds, account.studyProgram),
    })
    .returning({ id: accounts.id });
  if (!added) throw new Error(`The account ${account.name} was not added.`);
  await db
    .insert(accountRoles)
    .values(account.roles.map((role) => ({ accountId: added.id, role })));
  await db.insert(roleChanges).values({
    accountId: added.id,
    changedBy: by ?? added.id,
    action: "added",
    rolesBefore: [],
    rolesAfter: account.roles,
  });
  return added.id;
}

function programId(programIds: Map<string, number>, name: string): number {
  const id = programIds.get(name);
  if (id === undefined) {
    throw new Error(
      `The study program ${name} is missing. Apply the table changes first.`,
    );
  }
  return id;
}

async function studyProgramIds(db: Database): Promise<Map<string, number>> {
  const programs = await db.select().from(studyPrograms);
  return new Map(programs.map((program) => [program.name, program.id]));
}

async function hasAccounts(db: Database): Promise<boolean> {
  const [found] = await db.select({ id: accounts.id }).from(accounts).limit(1);
  return found !== undefined;
}

/**
 * Adds the sample periods. Those that have begun by today have moved the
 * students on already: the sample students are given their Semester and
 * Tahapan of today.
 */
async function addSamplePeriods(
  db: Database,
  periods: SamplePeriod[],
  today: string,
  by: string,
): Promise<void> {
  const movedOnAt = new Date();
  const added = await db
    .insert(academicPeriods)
    .values(
      periods.map((period) => ({
        ...period,
        studentsMovedOnAt: period.startsOn <= today ? movedOnAt : null,
      })),
    )
    .returning();
  await db.insert(academicPeriodChanges).values(
    added.map((period) => ({
      periodId: period.id,
      changedBy: by,
      action: "added" as const,
      startsOnAfter: period.startsOn,
      endsOnAfter: period.endsOn,
    })),
  );
}

/**
 * The Semester and Tahapan of a sample student: those of their angkatan
 * in the running period, set today.
 */
function sampleSemesterOf(
  cohortYear: number,
  running: SamplePeriod,
  today: string,
) {
  const semester = studentSemester(cohortYear, running);
  const stage = levelOf(semester);
  return {
    semester,
    stage,
    semesterInStage: semesterInStageOf(semester, stage),
    semesterSetOn: today,
  };
}

/**
 * Adds the students in their first year of a period, who fill the dorms,
 * and the few older students who wait for a kelompok pengasuhan.
 */
async function addSampleFirstYears(
  db: Database,
  period: SamplePeriod,
  today: string,
  programIds: Map<string, number>,
  by: string,
): Promise<void> {
  const firstYears = [
    ...sampleFirstYears(period.startYear),
    ...sampleWaitingSeniors(period.startYear),
  ];
  const added = await addStudents(
    db,
    firstYears.map(({ studyProgram, ...student }) => ({
      ...student,
      ...sampleSemesterOf(student.cohortYear, period, today),
      studyProgramId: programId(programIds, studyProgram),
    })),
    by,
  );
  if (added.length !== firstYears.length) {
    throw new Error("A sample NIM of a new student is used twice.");
  }
}

/**
 * Fills a freshly built database with the sample data, among it the
 * students in their first year of the running period, the dorm rooms
 * with some of the residents in them, one of whom holds BAM - Kordum in
 * each dorm with floor commanders, the dorm activities that repeat
 * and the one-off ones with the counts BAM made of them in the week
 * before today and the residents' clarifications of their absences in
 * every status, the residents' leave requests around today in every
 * status, the cleaning places of every dorm with a week of cleaning
 * duties around today, the residents' dorm violations around now,
 * waiting, in Masa advokasi and gone up to Pengelola Asrama, with their
 * appeals waiting, accepted and rejected, a resident called to explain
 * and residents given SP 1, SP 2 and SP 3, and the
 * kelompok pengasuhan of
 * every sample student but those of the new angkatan and a few of each
 * older one, whose groups are still to be formed, with a few evaluations of their mentors, one
 * replacement of a mentor, one closed survey period, a few notes their mentors wrote, the first two
 * meetings of the running period with their attendance lists and the
 * scores of that period for part of the groups, schedules of the PPKS
 * activities that are over, open today and still to come, with the
 * attendance of the sample students at them in every status and their
 * clarifications of it in every status, and two schedules of the special
 * and additional activities for chosen angkatan and classes, SIKU
 * gains and losses of the sample students, and their requests for a SIKU
 * gain in every status, consents to counselling in every status, and
 * voluntary requests and assignments of counselling in every status,
 * counselling
 * sessions Konselor wrote down, sharings of counselling data in every
 * status, health notes of
 * students in and out of the dorm in every category, and mental health
 * marks of dorm residents of both kinds, and health statuses of some
 * of those residents, and violation notes and
 * discipline penalties of this semester and the one before, and the
 * coaching statuses of some students their assessment lists, and the
 * posters of Pengumuman: running, still to come and over, and one
 * perombakan fixed today, whose old mentor still has a list to fill in.
 * Every role given is logged as the
 * work of the first sample account, the sample Kepala Unit, who is logged
 * as adding themselves.
 */
export async function fillWithSampleData(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    if (await hasAccounts(tx)) {
      throw new Error("Sample data goes only into a freshly built database.");
    }
    const programIds = await studyProgramIds(tx);

    let sampleActor: string | null = null;
    for (const [place, account] of SAMPLE_ACCOUNTS.entries()) {
      const id = await addSampleAccount(
        tx,
        account,
        place,
        programIds,
        sampleActor,
      );
      sampleActor ??= id;
    }
    if (sampleActor === null) throw new Error("There are no sample accounts.");
    const today = campusDay();
    const periods = samplePeriods(today);
    const [running] = periods;
    if (!running) throw new Error("There are no sample periods.");
    for (const { studyProgram, ...student } of SAMPLE_STUDENTS) {
      const studyProgramId = programId(programIds, studyProgram);
      const semester = sampleSemesterOf(student.cohortYear, running, today);
      const added = await addStudent(
        tx,
        { ...student, ...semester, studyProgramId },
        sampleActor,
      );
      if (!added) {
        throw new Error(`The sample NIM ${student.nim} is used twice.`);
      }
    }
    const changed = { changedAt: new Date(), changedBy: sampleActor };
    const special = SAMPLE_SPECIAL_ACTIVITIES.map((activity) => ({
      ...activity,
      semester: null,
    }));
    await tx.insert(ppksActivities).values(
      [...SAMPLE_PPKS_ACTIVITIES, ...special].map((activity) => ({
        ...activity,
        ...changed,
      })),
    );
    await addSamplePeriods(tx, periods, today, sampleActor);
    const schedules = await addSampleActivitySchedules(
      tx,
      periods,
      today,
      sampleActor,
    );
    await addSampleExtraSchedules(tx, periods, today, sampleActor);
    await addSampleActivityAttendances(tx, schedules, SAMPLE_STUDENTS, today);
    await addSampleClarifications(tx, schedules, SAMPLE_STUDENTS, today);
    await addSampleFirstYears(tx, running, today, programIds, sampleActor);
    await addSampleDorms(tx);
    await addSampleKordums(tx, sampleActor);
    await addSampleDormDamage(tx, sampleActor);
    const dormActivities = await addSampleDormActivities(
      tx,
      today,
      sampleActor,
    );
    const dormCounts = await addSampleDormCounts(tx, dormActivities, today);
    await addSampleFloorCounts(tx, dormActivities, today);
    await addSampleDormLeaves(tx, today);
    await addSampleDormCleaning(tx, today);
    await addSampleFloorSwitches(tx, today);
    await addSampleDormViolations(tx);
    await addSampleDormWarnings(tx, running);
    await addSampleDormFollowUps(tx);
    await addSampleDormClarifications(tx, dormCounts);
    const grouped = [
      ...SAMPLE_STUDENTS,
      ...sampleGroupedFirstYears(running.startYear),
    ];
    const groups = await addSampleMentorGroups(tx, grouped, today);
    await addSampleMentoringNotes(tx, groups, grouped, today);
    await addSampleMentoringMeetings(tx, groups, grouped, running, today);
    await addSampleMentoringScores(tx, groups, grouped, running, today);
    await addSampleMentorEvaluations(tx, groups, periods, sampleActor);
    await addSampleMentorReplacements(tx, groups, sampleActor);
    const surveys = await addSampleSurveyPeriods(tx, periods, sampleActor);
    await addSampleSurveyAnswers(tx, surveys, groups, grouped);
    const sikuEntryIds = await addSampleSikuAdjustments(tx, today);
    await addSampleSikuRequests(tx, today, sikuEntryIds);
    await addSampleSkpm(tx, today);
    await addSampleCharacterAssessments(tx, today);
    await addSampleCoachingStatuses(tx, today);
    await addSampleCounsellingConsents(tx, today);
    // A sample Penugasan is sent from a penalty, which must be there first.
    await addSampleDisciplinePenalties(tx, periods, today);
    await addSampleCounsellingSchedules(tx, today);
    await addSampleCounsellingSessions(tx, today);
    await addSampleCounsellingCases(tx, today);
    await addSampleCounsellorDuties(tx, today);
    await addSampleCounsellingSharings(tx, today);
    await addSampleFitnessScores(tx, groups, today);
    await addSampleHealthNotes(tx, today);
    await addSampleDormHealthNotes(tx, today);
    await addSampleMentalHealthMarks(tx, today);
    await addSampleDormHealthStatuses(tx, today);
    await addSampleMentalHealthScreenings(tx, today);
    await addSampleViolationNotes(tx, periods, today);
    await addSampleAnnouncements(tx, today, sampleActor);
    // Last, so that the rest is filled in for the groups as they were.
    await addSampleRegrouping(tx, groups, running, sampleActor);
  });
}
