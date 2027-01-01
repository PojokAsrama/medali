// Sample Tahun akademik of this file: 2710 to 2710.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import type { Resident } from "./activity-audience";
import type { ActivityRow } from "./activity-row";
import type { DayPart } from "./day-change";
import { addTestActivity, TEST_ROW } from "./test-activities";
import { addTestResidents } from "./test-leave";
import { addTestActor } from "./test-records";
import { addApprovedLeave } from "./test-returns";
import { TOMORROW_NOTICE, tomorrowWords } from "./tomorrow-notice";

const inTestDatabase = withTestDatabase();

const DAY = "2026-10-14";
const WOMAN: Resident = {
  dorm: "cipta_bakti",
  religion: "islam",
  studyProgramId: 1,
};

function activity(more: Partial<ActivityRow>): ActivityRow {
  return { ...TEST_ROW, ...more };
}

function part(more: Partial<DayPart>): DayPart {
  return {
    dorm: null,
    time: "05:00",
    timeKind: "start",
    place: "",
    religionPlaces: [],
    clothes: "",
    links: [],
    deadline: null,
    ...more,
  };
}

describe("tomorrowWords", () => {
  it("counts the activities and names the first", () => {
    const rows = [
      activity({ name: "Belajar malam", startTime: "19:30" }),
      activity({ name: "Apel Pagi", startTime: "05:30" }),
    ];
    expect(tomorrowWords(rows, WOMAN, DAY)).toBe(
      "2 kegiatan. Pertama: Apel Pagi 05.30.",
    );
    expect(tomorrowWords(rows.slice(1), WOMAN, DAY)).toBe(
      "1 kegiatan: Apel Pagi 05.30.",
    );
  });

  it("leaves out what is for others, and says nothing when nothing is left", () => {
    const rows = [
      activity({ audience: "men" }),
      activity({ religions: ["catholic"] }),
      activity({ studyProgramIds: [2] }),
    ];
    expect(tomorrowWords(rows, WOMAN, DAY)).toBeNull();
  });

  it("takes the time a schedule message gave her dorm", () => {
    const row = activity({
      name: "Apel Pagi",
      dayChanges: [
        {
          day: DAY,
          startTime: "04:40",
          endTime: "05:40",
          isCancelled: false,
          parts: [
            part({ dorm: "dana_rakca", time: "04:40" }),
            part({ dorm: "cipta_bakti", time: "04:55" }),
          ],
        },
      ],
    });
    expect(tomorrowWords([row], WOMAN, DAY)).toBe(
      "1 kegiatan: Apel Pagi 04.55.",
    );
  });
});

describe("Kegiatan besok", () => {
  const TODAY = "2710-10-12";

  /** Two residents of Cipta Bakti, and one daily activity. */
  async function addHousehold(db: Database) {
    const residents = await addTestResidents(db, 2710, "Prodi Uji Notifikasi", [
      "9936710001",
      "9936710002",
    ]);
    const by = (await addTestActor(db, "Pengelola", ["dorm_manager"])).id;
    await addTestActivity(db, by, {
      versions: [{ name: "Apel Pagi", startsOn: "2710-08-01" }],
      daysOff: ["2710-10-20"],
    });
    const receivers = residents.map(({ studentId }, place) => ({
      accountId: `akun-${place}`,
      studentId,
    }));
    return { by, receivers };
  }

  it("tells residents of the day after, and nobody who lives in no dorm", async () => {
    await inTestDatabase(async (db) => {
      const { receivers } = await addHousehold(db);
      const staff = { accountId: "akun-pegawai", studentId: null };
      const messages = await TOMORROW_NOTICE.messagesFor(
        db,
        [...receivers, staff],
        TODAY,
      );
      expect([...messages.keys()].sort()).toEqual(["akun-0", "akun-1"]);
      expect(messages.get("akun-0")).toEqual({
        title: expect.stringMatching(/^Kegiatan [A-Z][a-z]+, 13 Okt$/),
        body: "1 kegiatan: Apel Pagi 05.30.",
        path: "/buka/kegiatan",
      });
    });
  });

  it("tells nothing the evening before a day off", async () => {
    await inTestDatabase(async (db) => {
      const { receivers } = await addHousehold(db);
      const messages = await TOMORROW_NOTICE.messagesFor(
        db,
        receivers,
        "2710-10-19",
      );
      expect(messages.size).toBe(0);
    });
  });

  it("leaves out a resident on approved leave all day, not one away for a part", async () => {
    await inTestDatabase(async (db) => {
      const { by, receivers } = await addHousehold(db);
      const [whole, partly] = receivers;
      await addApprovedLeave(db, whole?.studentId ?? "", by, {
        startsAt: "2710-10-12T17:00",
        endsAt: "2710-10-14T17:00",
      });
      await addApprovedLeave(db, partly?.studentId ?? "", by, {
        startsAt: "2710-10-13T09:00",
        endsAt: "2710-10-14T17:00",
      });
      const messages = await TOMORROW_NOTICE.messagesFor(db, receivers, TODAY);
      expect([...messages.keys()]).toEqual(["akun-1"]);
    });
  });
});
