import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { stageInSql } from "@/academic-periods/semester-in-sql";
import {
  dormCompanions,
  dormResidentChoices,
  dormRooms,
  students,
} from "@/db/schema";
import type { DormId } from "./dorms";
import { DORM_STAGE } from "./resident-rule";

/**
 * The day the dorm rule is read on, for each student's own Tahapan that
 * day. Null while no academic period runs: no Reguler student lives in
 * the dorm then, only Internasional and Pembibitan students do.
 */
export type DormDay = string | null;

/** A name of its own, so a read that joins the duties too is not confused. */
const DUTY_NAME = "active_duty";
const duty = alias(dormCompanions, DUTY_NAME);

/**
 * The dorm a student row serves as an Aktif kakak pendamping, or null.
 * Found by the key of the duty, which is the student.
 */
const ACTIVE_DUTY_DORM = sql`(select ${duty.dorm}
  from ${dormCompanions} as ${sql.identifier(DUTY_NAME)}
  where ${duty.studentId} = ${students.id} and ${duty.isActive})`;

const CHOICE_NAME = "hand_choice";
const choice = alias(dormResidentChoices, CHOICE_NAME);
const NON_RESIDENT = "non_resident";

/**
 * Where a choice made by hand puts a student row, as text: the dorm, or
 * "non_resident" for "Non asrama". Null without a choice. Found by the key
 * of the choice, which is the student.
 */
const CHOSEN_DORM = sql`(select coalesce(${choice.dorm}::text, ${NON_RESIDENT})
  from ${dormResidentChoices} as ${sql.identifier(CHOICE_NAME)}
  where ${choice.studentId} = ${students.id})`;

function inFirstYear(dormDay: DormDay): SQL | undefined {
  if (dormDay === null) return sql`false`;
  return and(
    eq(students.entryPath, "regular"),
    eq(stageInSql(dormDay), DORM_STAGE),
  );
}

/**
 * The dorm of the usual rule for an active student row: Reguler in
 * Tahapan Penanaman on the day, Internasional and Pembibitan too, in Dana Rakca or Cipta
 * Bakti; else Internasional and Pembibitan in Wismantara.
 */
function usualDorm(dormDay: DormDay): SQL {
  return sql`(case
    when ${inFirstYear(dormDay)} then
      case when ${students.sex} = 'male'
        then 'dana_rakca' else 'cipta_bakti' end
    when ${students.isInternational} or ${students.isSeedling} then
      case when ${students.sex} = 'male'
        then 'wismantara_putra' else 'wismantara_putri' end
    else null
  end)::dorm`;
}

/**
 * The dorm an active student row lives in as if they were no kakak
 * pendamping: where a choice made by hand puts them, else the usual rule.
 */
function homeDorm(dormDay: DormDay): SQL {
  return sql`(case ${CHOSEN_DORM}
    when ${NON_RESIDENT} then null
    else coalesce(${CHOSEN_DORM}::dorm, ${usualDorm(dormDay)})
  end)`;
}

function ofActiveStudent(dorm: SQL): SQL<DormId | null> {
  return sql<DormId | null>`(case
    when ${students.deletedAt} is not null then null
    when ${students.status} <> 'active' then null
    else ${dorm}
  end)`;
}

/**
 * The dorm a student row lives in, worked out by the database for a read
 * of many students: the same answer as `dormOf`, which a check confirms.
 * An Aktif kakak pendamping lives in the dorm they serve, anyone else
 * where a choice made by hand puts them, else by the usual rule. Null for
 * a student who lives in no dorm or is removed, on the day given.
 */
export function dormInSql(dormDay: DormDay): SQL<DormId | null> {
  return ofActiveStudent(
    sql`coalesce(${ACTIVE_DUTY_DORM}, ${homeDorm(dormDay)})`,
  );
}

/**
 * The dorm a student row lives in by the usual rule, as if they were no
 * kakak pendamping and nothing was chosen by hand: whether they may be
 * named one is decided by it.
 */
export function usualDormInSql(dormDay: DormDay): SQL<DormId | null> {
  return ofActiveStudent(usualDorm(dormDay));
}

/**
 * The dorm whose rooms a student row takes a place in as a resident. An
 * Aktif kakak pendamping takes none: they have the room of their duty.
 * Anyone else takes one in the dorm a choice made by hand puts them in,
 * else in that of the usual rule.
 */
export function roomDormInSql(dormDay: DormDay): SQL<DormId | null> {
  return sql<DormId | null>`(case
    when ${ACTIVE_DUTY_DORM} is not null then null
    else ${ofActiveStudent(homeDorm(dormDay))}
  end)`;
}

/** The students who live in any of the dorms, for the `where` of a read. */
export function livesInAny(dorms: readonly DormId[], dormDay: DormDay): SQL {
  if (dorms.length === 0) return sql`false`;
  return inArray(dormInSql(dormDay), [...dorms]);
}

/** The students who live in one dorm, for the `where` of a read. */
export function livesIn(dorm: DormId, dormDay: DormDay): SQL {
  return sql`${dormInSql(dormDay)} = ${dorm}`;
}

/**
 * The residents of one dorm who take a place in its rooms: all but its
 * kakak pendamping. For the `where` of a read.
 */
export function takesRoomIn(dorm: DormId, dormDay: DormDay): SQL {
  return sql`${roomDormInSql(dormDay)} = ${dorm}`;
}

/**
 * Whether a room is the one a student row has a resident place in, in the
 * dorm they live in: `dorm`, worked out by `dormInSql`. An Aktif kakak
 * pendamping has no resident place: one left behind in the dorm they
 * serve is not their room. For the join of a read.
 */
export function isPlaceRoomOf(dorm: SQL<DormId | null>): SQL {
  return sql`(${dormRooms.dorm} = ${dorm} and ${ACTIVE_DUTY_DORM} is null)`;
}
