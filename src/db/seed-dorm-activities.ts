import { randomUUID } from "node:crypto";
import type { Database } from "./connect";
import {
  type SampleActivityVersion,
  sampleDormActivities,
} from "./sample-dorm-activities";
import type { KeptSampleActivity } from "./sample-dorm-counts";
import {
  dormActivities,
  dormActivityDaysOff,
  dormActivityVersions,
} from "./schema";
import { listStudyPrograms } from "./study-programs";

/** A sample version as it is kept: its study programs by their keys. */
function keptVersion(
  version: SampleActivityVersion,
  programIds: Map<string, number>,
) {
  const { studyPrograms, ...kept } = version;
  const studyProgramIds = studyPrograms.map((name) => {
    const id = programIds.get(name);
    if (id === undefined) throw new Error(`No study program ${name}.`);
    return id;
  });
  return { ...kept, studyProgramIds };
}

/**
 * Adds the sample dorm activities around a day, with their versions and
 * their days off, as the work of one account, and gives them back with
 * their keys. `day` is today on campus.
 */
export async function addSampleDormActivities(
  db: Database,
  day: string,
  by: string,
): Promise<KeptSampleActivity[]> {
  const added = sampleDormActivities(day).map((sample) => ({
    id: randomUUID(),
    sample,
  }));
  if (added.length === 0) return added;
  const changed = { changedAt: new Date(), changedBy: by };
  const programs = await listStudyPrograms(db);
  const programIds = new Map(programs.map(({ id, name }) => [name, id]));

  await db
    .insert(dormActivities)
    .values(added.map(({ id }) => ({ id, ...changed })));
  await db.insert(dormActivityVersions).values(
    added.flatMap(({ id, sample }) =>
      sample.versions.map((version) => ({
        ...keptVersion(version, programIds),
        activityId: id,
      })),
    ),
  );
  const daysOff = added.flatMap(({ id, sample }) =>
    sample.daysOff.map((dayOff) => ({ activityId: id, day: dayOff })),
  );
  if (daysOff.length > 0) await db.insert(dormActivityDaysOff).values(daysOff);
  return added;
}
