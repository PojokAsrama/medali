import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  notExists,
  or,
  type SQL,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import {
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormLeaves,
  dormViolations,
  students,
} from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { dormInSql } from "@/dorms/resident-condition";
import { pageWithin } from "@/ui/list-pages";
import { APPROVED_STATUSES } from "./leave-ids";
import { excusesAfter, spanOfHeld } from "./leave-store";
import { type KeptType, readOfferedTypes } from "./offered-types";
import { type ProposingCount, readProposingCounts } from "./proposing-counts";
import type { OfferedType } from "./violation-draft";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import {
  type ByMark,
  type HeldMark,
  proposedFor,
  proposedMark,
  type ViolationProposal,
} from "./violation-proposal";

/*
 * Nothing keeps a proposal: it is read from the marks of the floors each
 * time, so it follows every change of them by itself.
 */

export interface ViolationProposals {
  rows: ViolationProposal[];
  /** How many proposals there are in all. */
  matching: number;
  page: number;
}

/** What the proposals are read from. */
export interface ProposalSource {
  counts: ProposingCount[];
  /** The types that are on, by key, with their points now. */
  typesOn: ReadonlyMap<string, KeptType>;
  /** Which marks are read: those of the students an account may see. */
  which: SQL | undefined;
  now: Date;
}

/** A count with those of its types that are on. */
interface Proposing extends ProposingCount {
  types: ByMark<OfferedType>;
}

/** The counts that have a type that is on, with only such types. */
function withTypesOn({ counts, typesOn }: ProposalSource): Proposing[] {
  const typeOn = (id: string | null): OfferedType | null => {
    const type = id === null ? undefined : typesOn.get(id);
    return id === null || type === undefined ? null : { id, ...type };
  };
  const proposing: Proposing[] = [];
  for (const each of counts) {
    const late = typeOn(each.typeIds.late);
    const absent = typeOn(each.typeIds.absent);
    if (late === null && absent === null) continue;
    proposing.push({ ...each, types: { late, absent } });
  }
  return proposing;
}

/** No approved leave of the resident covers the activity: that is Izin. */
function notOnLeave(db: Database, held: ProposingCount): SQL {
  const { start, end } = spanOfHeld(held);
  return notExists(
    db
      .select({ id: dormLeaves.id })
      .from(dormLeaves)
      .where(
        and(
          eq(dormLeaves.studentId, dormAttendanceMarks.studentId),
          inArray(dormLeaves.status, APPROVED_STATUSES),
          lt(dormLeaves.startsAt, end),
          excusesAfter(start),
        ),
      ),
  );
}

/**
 * The form or a BAM file has no violation in force of this type for the
 * resident on that day: that would be the same absence. One proposed
 * from another activity of the day is not looked at.
 */
function notRecordedAs(db: Database, typeId: string, day: string): SQL {
  return notExists(
    db
      .select({ id: dormViolations.id })
      .from(dormViolations)
      .where(
        and(
          eq(dormViolations.studentId, dormAttendanceMarks.studentId),
          eq(dormViolations.typeId, typeId),
          eq(dormViolations.day, day),
          isNull(dormViolations.attendanceCountId),
          isNull(dormViolations.cancelledAt),
          isNull(dormViolations.removedAt),
        ),
      ),
  );
}

/**
 * The marks of a count it proposes a type for: Telat and Tidak hadir, as
 * `proposedMark` tells them. Only a saved floor gives its residents
 * marks, so a resident of a floor not filled has none.
 */
function proposedIn(db: Database, each: Proposing): SQL | undefined {
  const { late, absent } = each.types;
  return and(
    eq(dormAttendanceMarks.countId, each.countId),
    or(
      late === null
        ? undefined
        : and(
            eq(dormAttendanceMarks.reason, "late"),
            notRecordedAs(db, late.id, each.day),
          ),
      absent === null
        ? undefined
        : and(
            eq(dormAttendanceMarks.isAbsent, true),
            notRecordedAs(db, absent.id, each.day),
          ),
    ),
    notOnLeave(db, each),
  );
}

/**
 * The mark has no violation yet. One cancelled before its announcement
 * is left out, so its proposal comes back; one removed as a wrong entry
 * is not.
 */
function notScheduled(db: Database): SQL {
  return notExists(
    db
      .select({ id: dormViolations.id })
      .from(dormViolations)
      .where(
        and(
          eq(dormViolations.attendanceCountId, dormAttendanceMarks.countId),
          eq(dormViolations.studentId, dormAttendanceMarks.studentId),
          isNull(dormViolations.cancelledAt),
        ),
      ),
  );
}

type Dorm = ReturnType<typeof dormInSql>;

async function countMarks(db: Database, where: SQL | undefined) {
  const [counted] = await db
    .select({ matching: count() })
    .from(dormAttendanceMarks)
    .innerJoin(students, eq(students.id, dormAttendanceMarks.studentId))
    .where(where);
  return counted?.matching ?? 0;
}

/** A page of marks, the latest day first, those of one activity by name. */
function readMarks(
  db: Database,
  where: SQL | undefined,
  dorm: Dorm,
  page: number,
  pageSize: number,
) {
  return db
    .select({
      countId: dormAttendanceMarks.countId,
      studentId: students.id,
      name: students.name,
      nim: students.nim,
      dorm,
      isAbsent: dormAttendanceMarks.isAbsent,
      reason: dormAttendanceMarks.reason,
    })
    .from(dormAttendanceMarks)
    .innerJoin(students, eq(students.id, dormAttendanceMarks.studentId))
    .innerJoin(
      dormAttendanceCounts,
      eq(dormAttendanceCounts.id, dormAttendanceMarks.countId),
    )
    .where(where)
    .orderBy(
      desc(dormAttendanceCounts.day),
      asc(dormAttendanceMarks.countId),
      asc(students.name),
      asc(students.nim),
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

interface MarkedResident extends HeldMark {
  countId: string;
  studentId: string;
  name: string;
  nim: string;
  dorm: DormId | null;
}

/** The proposal a mark makes, or null for none. */
function proposalOf(
  { isAbsent, reason, dorm, ...resident }: MarkedResident,
  from: Proposing | undefined,
): ViolationProposal | null {
  const mark = proposedMark({ isAbsent, reason });
  if (from === undefined || mark === null || dorm === null) return null;
  const type = proposedFor({ isAbsent, reason }, from.types);
  if (type === null) return null;
  return {
    ...resident,
    dorm,
    day: from.day,
    activityName: from.activityName,
    mark,
    typeId: type.id,
    typeName: type.name,
    points: type.points,
  };
}

/**
 * A page of the proposals of some counts: the residents who live in a
 * dorm today and are marked Telat or Tidak hadir in a filled floor, with
 * a type that is on, no approved leave over the activity, and no
 * violation of that mark yet.
 */
export async function readProposalsOf(
  db: Database,
  source: ProposalSource,
  page: number,
  pageSize: number,
): Promise<ViolationProposals> {
  const proposing = withTypesOn(source);
  if (proposing.length === 0) return { rows: [], matching: 0, page: 1 };
  const dorm = dormInSql(await readDormDay(db, campusDay(source.now)));
  const where = and(
    or(...proposing.map((each) => proposedIn(db, each))),
    source.which,
    isNotNull(dorm),
    notScheduled(db),
  );
  const matching = await countMarks(db, where);
  const shown = pageWithin(page, matching, pageSize);
  const marks = await readMarks(db, where, dorm, shown, pageSize);

  const byId = new Map(proposing.map((each) => [each.countId, each]));
  const rows = marks
    .map((mark) => proposalOf(mark, byId.get(mark.countId)))
    .filter((proposal) => proposal !== null);
  return { rows, matching, page: shown };
}

/**
 * "Usulan otomatis": the marks of the floors filled on the last 7 days
 * and today that may be scheduled as violations at `now`, by the
 * server's clock, of the students `visible` holds, 20 a page.
 */
export async function readViolationProposals(
  db: Database,
  visible: SQL,
  now: Date,
  page: number,
): Promise<ViolationProposals> {
  const [counts, types] = await Promise.all([
    readProposingCounts(db, now),
    readOfferedTypes(db),
  ]);
  const typesOn = new Map(types.map((type) => [type.id, type]));
  const source = { counts, typesOn, which: visible, now };
  return readProposalsOf(db, source, page, VIOLATIONS_PAGE_SIZE);
}
