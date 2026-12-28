import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormWorshipDuties, dormWorshipStaff, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { dormInSql } from "@/dorms/resident-condition";
import {
  WORSHIP_GROUP_RELIGIONS,
  type WorshipGroup,
} from "@/dorms/worship-groups";
import { searchText } from "@/ui/search-text";
import { matchesSearch } from "./room-list";

/** How many residents one search for "Tambah staf" offers. */
const PICKS_SHOWN = 10;

export interface Officer {
  id: string;
  name: string;
  nim: string;
}

/** "Petugas Kerohanian" of one group on one date. */
export interface OfficerPanelView {
  group: WorshipGroup;
  /** The groups the account manages. */
  groups: WorshipGroup[];
  day: string;
  duty: Officer[];
  staff: Officer[];
}

const PERSON = { id: students.id, name: students.name, nim: students.nim };

export async function readOfficerPanel(
  db: Database,
  group: WorshipGroup,
  groups: WorshipGroup[],
  day: string,
): Promise<OfficerPanelView> {
  const staff = dormWorshipStaff;
  const duties = dormWorshipDuties;
  const byName = [asc(students.name), asc(students.nim)];
  const [onDuty, onStaff] = await Promise.all([
    db
      .select(PERSON)
      .from(duties)
      .innerJoin(students, eq(students.id, duties.studentId))
      .where(
        and(
          eq(duties.group, group),
          eq(duties.day, day),
          isNull(duties.removedAt),
        ),
      )
      .orderBy(...byName),
    db
      .select(PERSON)
      .from(staff)
      .innerJoin(students, eq(students.id, staff.studentId))
      .where(and(eq(staff.group, group), isNull(staff.removedAt)))
      .orderBy(...byName),
  ]);
  return { group, groups, day, duty: onDuty, staff: onStaff };
}

/**
 * The residents of the group's religions whose name or NIM holds the text,
 * 10 at most. `query` comes from outside.
 */
export async function searchGroupResidents(
  db: Database,
  group: WorshipGroup,
  query: unknown,
  day: string,
): Promise<Officer[]> {
  const text = typeof query === "string" ? searchText(query) : null;
  if (text === null) return [];
  const dorm = dormInSql(await readDormDay(db, day));
  return db
    .select(PERSON)
    .from(students)
    .where(
      and(
        isNotNull(dorm),
        inArray(students.religion, [...WORSHIP_GROUP_RELIGIONS[group]]),
        matchesSearch(text),
      ),
    )
    .orderBy(asc(students.name), asc(students.nim))
    .limit(PICKS_SHOWN);
}
