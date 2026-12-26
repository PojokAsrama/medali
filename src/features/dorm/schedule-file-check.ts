import { and, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  dormActivities,
  dormActivityDaysOff,
  dormActivityVersions,
  studyPrograms,
} from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import { ONE_OFF } from "./activity-ids";
import { ACTIVITIES_NOT_ALLOWED } from "./activity-messages";
import { inputOf } from "./activity-store";
import {
  type ComparedActivity,
  compareSchedule,
  type KeptActivity,
} from "./schedule-comparison";
import { activitiesOfFile, readScheduleFile } from "./schedule-file";
import {
  type SchedulePreview,
  schedulePreviewOf,
} from "./schedule-file-preview";

/** Who may upload a schedule file: those who may change and remove activities. */
export function mayUploadSchedule(actor: Pick<Account, "roles">): boolean {
  return may(actor.roles, "manage_dorm_activities");
}

/** The days off of every activity, by its key, the earliest first. */
async function readAllDaysOff(db: Database): Promise<Map<string, string[]>> {
  const rows = await db
    .select()
    .from(dormActivityDaysOff)
    .orderBy(dormActivityDaysOff.day);
  const byActivity = new Map<string, string[]>();
  for (const { activityId, day } of rows) {
    const days = byActivity.get(activityId);
    if (days) days.push(day);
    else byActivity.set(activityId, [day]);
  }
  return byActivity;
}

/**
 * The repeating activities as they are now, and of the removed ones those
 * with a code of BAM vercel.
 */
async function readKeptActivities(db: Database): Promise<KeptActivity[]> {
  const rows = await db
    .select({ activity: dormActivities, version: dormActivityVersions })
    .from(dormActivities)
    .innerJoin(
      dormActivityVersions,
      eq(dormActivityVersions.activityId, dormActivities.id),
    )
    .where(
      and(
        isNull(dormActivityVersions.shownUntil),
        ne(dormActivityVersions.pattern, ONE_OFF),
        or(isNull(dormActivities.deletedAt), isNotNull(dormActivities.bamCode)),
      ),
    );
  const daysOff = await readAllDaysOff(db);
  return rows.map(({ activity, version }) => ({
    id: activity.id,
    bamCode: activity.bamCode,
    isRemoved: activity.deletedAt !== null,
    input: inputOf(version, daysOff.get(activity.id) ?? []),
  }));
}

/**
 * Reads a sent schedule file from the start and says, activity by
 * activity, what saving it on `today`, the day on campus, would do. Saves
 * nothing, and keeps nothing of the file.
 */
export async function checkScheduleFile(
  db: Database,
  file: SentFile,
  today: string,
): Promise<Parsed<ComparedActivity[]>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const lines = readScheduleFile(text.value);
  if (!lines.ok) return lines;
  const kept = await readKeptActivities(db);
  const programs = await db
    .select({ id: studyPrograms.id })
    .from(studyPrograms);
  const facts = {
    kept,
    studyProgramIds: new Set(programs.map(({ id }) => id)),
    today,
  };
  const activities = activitiesOfFile(lines.value, today);
  return { ok: true, value: compareSchedule(activities, facts) };
}

/**
 * What a schedule file would do if it were saved now, for Pengelola
 * Asrama, BAM - BPHK and BAM - Kabid Sisfo. Saves nothing.
 */
export async function previewScheduleFile(
  db: Database,
  actor: Pick<Account, "roles">,
  file: SentFile,
  today: string = campusDay(),
): Promise<Parsed<SchedulePreview>> {
  if (!mayUploadSchedule(actor)) return ACTIVITIES_NOT_ALLOWED;
  const compared = await checkScheduleFile(db, file, today);
  if (!compared.ok) return compared;
  return { ok: true, value: schedulePreviewOf(compared.value) };
}
