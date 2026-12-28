// Sample Tahun akademik of this file: 3920 to 3920.
// Sample NIMs of this file: 9939200000 to 9939200099.
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, dormLeaves } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readDormDay } from "@/dorms/dorm-day";
import { DORM_IDS } from "@/dorms/dorms";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import {
  loadDormHealth,
  loadMentalPanel,
  loadPhysicalPanel,
} from "./dashboard-health";
import { ActivitiesPart, BarsPart, LeavePart } from "./dashboard-parts";
import { shareDashboardReads } from "./dashboard-shared";
import { dashboardReads, loadDashboard } from "./dashboard-view";
import { addTestActivity } from "./test-activities";
import { addTestCount } from "./test-clarifications";
import { countDormRuleQuestions } from "./test-dorm-rule";
import {
  addHealthActor,
  addHealthGroup,
  addHealthScores,
  type HealthActor,
} from "./test-health";
import { EVERYONE } from "./test-records";

vi.mock("@/dorms/dorm-day", async (actual) => {
  const real = await actual<typeof import("@/dorms/dorm-day")>();
  return { readDormDay: vi.fn(real.readDormDay) };
});

const inTestDatabase = withTestDatabase();

/* Angkatan 3920 is in semester 1 in this period, so it lives in the dorm. */
const ODD_3920 = {
  startYear: 3920,
  term: "odd",
  startsOn: "3920-08-01",
  endsOn: "3921-01-31",
} as const;
const TODAY = "3920-10-14";
const YESTERDAY = "3920-10-13";
// 10:00 on campus on 14 October 3920.
const MOMENT = new Date("3920-10-14T03:00:00Z");

/**
 * Enough for every read of the tab to be asked: two residents, a count
 * of yesterday that approved leave changes, one of them out now, and a
 * fitness score that puts one in Perlu tindak lanjut medis.
 */
async function addRecords(db: Database) {
  await db.insert(academicPeriods).values(ODD_3920);
  const program = await addTestProgram(db, "Prodi Uji Bacaan Dashboard");
  const resident = (nim: string, sex: "female" | "male") =>
    addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji Bacaan ${nim.slice(-2)}`,
      cohortYear: 3920,
      sex,
    });
  const ani = await resident("9939200001", "female");
  const budi = await resident("9939200002", "male");
  const head = await addHealthActor(db, "Kepala Uji Bacaan", ["head_of_unit"]);
  const activityId = await addTestActivity(db, head.id, {
    versions: [{ startsOn: "3920-08-01" }],
  });
  await addTestCount(db, {
    activityId,
    day: YESTERDAY,
    byId: head.id,
    marks: {
      [ani]: { isAbsent: true, note: "" },
      [budi]: { isAbsent: false, note: "" },
    },
  });
  await db.insert(dormLeaves).values({
    id: crypto.randomUUID(),
    studentId: ani,
    kind: "outing",
    startsAt: new Date(`${YESTERDAY}T08:00:00+07:00`),
    endsAt: new Date(`${TODAY}T16:00:00+07:00`),
    purpose: "Pulang ke rumah",
    destination: "Bogor",
    contact: "",
    status: "approved",
    sentAt: MOMENT,
    decidedBy: head.id,
    decidedAt: MOMENT,
  });
  const group = await addHealthGroup(db, program, [ani, budi]);
  await addHealthScores(db, head, group, [{ studentId: ani, score: 40 }]);
  return { head };
}

const READER = { visible: EVERYONE, namesVisible: EVERYONE };

/** One opening of the tab, every panel at once. */
async function openTab(db: Database, head: HealthActor) {
  const shared = shareDashboardReads(db, MOMENT, DORM_IDS);
  const [view, health] = await Promise.all([
    loadDashboard(db, READER, MOMENT, 1, DORM_IDS, shared),
    loadDormHealth(db, head, MOMENT, DORM_IDS, shared),
  ]);
  return { view, health };
}

/** One opening of the tab as its page shows it: each panel on its own, asking the reads it needs. */
async function openPanels(db: Database, head: HealthActor) {
  const shared = shareDashboardReads(db, MOMENT, DORM_IDS);
  const reads = dashboardReads(db, READER, MOMENT, DORM_IDS, shared);
  await Promise.all([
    // The four numbers.
    Promise.all([reads.residents(), reads.leave(), reads.lines()]),
    ActivitiesPart({ reads, page: 1, mayCount: false, dorm: "semua" }),
    BarsPart({ reads, dorms: DORM_IDS }),
    LeavePart({ reads }),
    loadPhysicalPanel(db, head, shared),
    loadMentalPanel(db, head, MOMENT, shared),
  ]);
}

describe("one opening of Dashboard asrama", () => {
  it("reads the date the dorm rule uses once", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addRecords(db);
      vi.mocked(readDormDay).mockClear();

      const { view, health } = await openTab(db, head);

      expect(readDormDay).toHaveBeenCalledTimes(1);
      expect(view.residents).toMatchObject({ cipta_bakti: 1, dana_rakca: 1 });
      expect(view.out?.total).toBe(1);
      expect(health.physical?.care).toHaveLength(1);
    });
  });

  it("works out the dorm each student lives in once, in one question to the database", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addRecords(db);

      const asked = await countDormRuleQuestions(db, () => openTab(db, head));

      expect(asked).toBe(1);
    });
  });

  it("shares the date and the residents among the panels that show on their own", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addRecords(db);
      vi.mocked(readDormDay).mockClear();

      const asked = await countDormRuleQuestions(db, () =>
        openPanels(db, head),
      );

      expect(readDormDay).toHaveBeenCalledTimes(1);
      expect(asked).toBe(1);
    });
  });
});
