import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { fixedCharacterGrades, semesterClosings } from "@/db/schema";
import { type Save, withOwnTestDatabase } from "@/db/test-database-at-once";
import {
  addTestActor,
  addTestPeriods,
  addTestProgram,
  addTestStudents,
} from "@/features/activities/test-records";
import type { Parsed } from "@/parsed";
import { ALREADY_CLOSED } from "./historical-period";
import { saveHistoricalGrades } from "./save-historical-grades";

/*
 * An uploaded period cannot be opened again, so no rows are removed after
 * a check: each check uploads a period of its own, and the database is
 * dropped at the end.
 */
const own = withOwnTestDatabase("historis");

/** A day after both periods of every year below have ended. */
const TODAY = "7480-09-01";

const FILE = {
  name: "nilai-lama.csv",
  bytes: new TextEncoder().encode(
    "nim,kehadiran,pengasuhan,siku,skpm\n9974740001,90,80,70,75\n9974740002,90,80,70,",
  ),
};

let kepala: Awaited<ReturnType<typeof addTestActor>>;
let other: Awaited<ReturnType<typeof addTestActor>>;

beforeAll(async () => {
  kepala = await addTestActor(own.db, "Kepala Uji Historis Serentak", [
    "head_of_unit",
  ]);
  other = await addTestActor(own.db, "Kepala Lain Uji Historis Serentak", [
    "head_of_unit",
  ]);
  const programId = await addTestProgram(own.db, "UJIHISTORISSERENTAK");
  await addTestStudents(own.db, programId, [
    { nim: "9974740001", name: "Ani Uji Historis Serentak", cohortYear: 7470 },
    { nim: "9974740002", name: "Budi Uji Historis Serentak", cohortYear: 7470 },
  ]);
});

function upload(
  by: typeof kepala,
  id: string,
  periodId: string,
): Save<Parsed<string>> {
  return (db) => saveHistoricalGrades(db, by, id, periodId, FILE, TODAY);
}

async function gradesOf(periodId: string) {
  const closings = await own.db
    .select()
    .from(semesterClosings)
    .where(eq(semesterClosings.periodId, periodId));
  const grades = await own.db
    .select()
    .from(fixedCharacterGrades)
    .where(eq(fixedCharacterGrades.closingId, closings[0]?.id ?? ""));
  return { closings, grades };
}

describe("Simpan of a historical grade file pressed twice at the same moment", () => {
  it("keeps the file once, and answers the second press as the first", async () => {
    const { oddId } = await addTestPeriods(own.db, 7474);
    const id = crypto.randomUUID();

    const both = await own.atOnce(
      upload(kepala, id, oddId),
      upload(kepala, id, oddId),
    );

    expect(both.sooner).toEqual({
      ok: true,
      value: "Nilai historis Ganjil 7474/7475 tersimpan: 2 mahasiswa.",
    });
    expect(both.later).toEqual(both.sooner);
    const { closings, grades } = await gradesOf(oddId);
    expect(closings).toHaveLength(1);
    expect(grades).toHaveLength(2);
  });
});

describe("two people saving the same period at the same moment", () => {
  it("closes it once, and the second is told it is closed", async () => {
    const { oddId } = await addTestPeriods(own.db, 7475);

    const both = await own.atOnce(
      upload(kepala, crypto.randomUUID(), oddId),
      upload(other, crypto.randomUUID(), oddId),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(ALREADY_CLOSED);
    const { closings, grades } = await gradesOf(oddId);
    expect(closings).toHaveLength(1);
    expect(closings[0]?.closedBy).toBe(kepala.id);
    expect(grades).toHaveLength(2);
  });
});
