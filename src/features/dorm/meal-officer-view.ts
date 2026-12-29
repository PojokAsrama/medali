import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormMealDuties, dormMealStaff, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { dormInSql } from "@/dorms/resident-condition";
import { searchText } from "@/ui/search-text";
import { readOfficerDorm } from "./meal-officers";
import { matchesSearch } from "./room-list";
import type { Officer } from "./worship-officer-view";

/** How many residents one search for "Tambah staf" offers. */
const PICKS_SHOWN = 10;

/** "Petugas Konsumsi" on one date. */
export interface MealOfficerPanelView {
  day: string;
  duty: Officer[];
  staff: Officer[];
}

const PERSON = { id: students.id, name: students.name, nim: students.nim };

export async function readMealOfficerPanel(
  db: Database,
  day: string,
): Promise<MealOfficerPanelView> {
  const byName = [asc(students.name), asc(students.nim)];
  const [onDuty, onStaff] = await Promise.all([
    db
      .select(PERSON)
      .from(dormMealDuties)
      .innerJoin(students, eq(students.id, dormMealDuties.studentId))
      .where(and(eq(dormMealDuties.day, day), isNull(dormMealDuties.removedAt)))
      .orderBy(...byName),
    db
      .select(PERSON)
      .from(dormMealStaff)
      .innerJoin(students, eq(students.id, dormMealStaff.studentId))
      .where(isNull(dormMealStaff.removedAt))
      .orderBy(...byName),
  ]);
  const ineligible = new Set<string>();
  for (const { id } of onStaff) {
    if ((await readOfficerDorm(db, id, day)) === null) ineligible.add(id);
  }
  const marked = (officer: Officer) => ({
    ...officer,
    isIneligible: ineligible.has(officer.id),
  });
  return { day, duty: onDuty.map(marked), staff: onStaff.map(marked) };
}

/**
 * The residents of the two dorms whose name or NIM holds the text, 10 at
 * most. `query` comes from outside.
 */
export async function searchMealResidents(
  db: Database,
  query: unknown,
  day: string,
): Promise<Officer[]> {
  const text = typeof query === "string" ? searchText(query) : null;
  if (text === null) return [];
  const dorm = dormInSql(await readDormDay(db, day));
  return db
    .select(PERSON)
    .from(students)
    .where(and(inArray(dorm, [...COMMANDER_DORMS]), matchesSearch(text)))
    .orderBy(asc(students.name), asc(students.nim))
    .limit(PICKS_SHOWN);
}
