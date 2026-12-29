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
  dormViolationTypes,
} from "./schema";
import { listStudyPrograms } from "./study-programs";

/** The keys of what the samples name, by name. */
interface NamedIds {
  programs: Map<string, number>;
  violationTypes: Map<string, string>;
}

/** The key of a type of "Jenis pelanggaran", or null for "Tidak ada". */
function typeIdOf(name: string | null, ids: Map<string, string>) {
  if (name === null) return null;
  const id = ids.get(name);
  if (id === undefined) throw new Error(`No violation type ${name}.`);
  return id;
}

async function readTypeIds(db: Database): Promise<Map<string, string>> {
  const types = await db
    .select({ id: dormViolationTypes.id, name: dormViolationTypes.name })
    .from(dormViolationTypes);
  return new Map(types.map(({ id, name }) => [name, id]));
}

/** A sample version as it is kept: its study programs and types by their keys. */
function keptVersion(version: SampleActivityVersion, ids: NamedIds) {
  const { studyPrograms, lateType, absentType, ...kept } = version;
  const studyProgramIds = studyPrograms.map((name) => {
    const id = ids.programs.get(name);
    if (id === undefined) throw new Error(`No study program ${name}.`);
    return id;
  });
  return {
    ...kept,
    studyProgramIds,
    lateTypeId: typeIdOf(lateType, ids.violationTypes),
    absentTypeId: typeIdOf(absentType, ids.violationTypes),
  };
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
  const ids: NamedIds = {
    programs: new Map(programs.map(({ id, name }) => [name, id])),
    violationTypes: await readTypeIds(db),
  };

  await db
    .insert(dormActivities)
    .values(added.map(({ id }) => ({ id, ...changed })));
  await db.insert(dormActivityVersions).values(
    added.flatMap(({ id, sample }) =>
      sample.versions.map((version) => ({
        ...keptVersion(version, ids),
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
