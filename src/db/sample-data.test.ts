import { describe, expect, it } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import { studentSemester } from "@/academic-periods/student-semester";
import { pagesFor } from "@/auth/access";
import { isDay } from "@/db/is-day";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import {
  COMMANDER_ROOMS,
  floorOfRoom,
  ROTATION_START,
  rotatedRoom,
} from "@/dorms/floor-commanders";
import { dormOf } from "@/dorms/resident-rule";
import { companionDormOf } from "@/features/dorm/companion-dorms";
import { ORIGIN_AGENCIES, PROVINCES } from "@/features/students/fixed-lists";
import { isNim } from "@/features/students/input-limits";
import { CATEGORIES } from "@/features/students/labels";
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_PPKS_ACTIVITIES,
  SAMPLE_SPECIAL_ACTIVITIES,
  SAMPLE_STUDENTS,
  samplePeriods,
} from "./sample-data";
import {
  roomAfter,
  SAMPLE_COMPANIONS,
  SAMPLE_KORDUM_ROOM,
  SAMPLE_ROOMS,
  sampleCommanderPlaces,
  sampleCommanderRooms,
  sampleFirstYears,
  samplePlaces,
} from "./sample-dorms";
import type { SampleStudent } from "./sample-students";
import { religion, studentStatus } from "./schema";

/** A made-up Tanggal lahir is a real day, 17 to 20 years before the angkatan. */
function expectSampleBirthDate(student: SampleStudent): void {
  const day = student.birthDate ?? "";
  expect(isDay(day)).toBe(true);
  const age = student.cohortYear - Number(day.slice(0, 4));
  expect(age).toBeGreaterThanOrEqual(17);
  expect(age).toBeLessThanOrEqual(20);
}

/** A made-up Tempat lahir is a city or regency of at most 60 characters. */
function expectSampleBirthPlace(student: SampleStudent): void {
  const place = student.birthPlace ?? "";
  expect(place).toMatch(/^(Kota|Kabupaten) \S/);
  expect(place.length).toBeLessThanOrEqual(60);
}

describe("the sample accounts with two roles", () => {
  const twoRoles = SAMPLE_ACCOUNTS.filter((a) => a.roles.length === 2);

  it("are two: one who sees more pages, and one who has both Dashboards", () => {
    expect(twoRoles).toHaveLength(2);
  });

  it("show more pages than either of the roles alone, for the one who is not Pengasuh", () => {
    const staff = twoRoles.filter((a) => !a.roles.includes("mentor"));
    expect(staff).toHaveLength(1);
    const roles = staff[0]?.roles ?? [];
    const together = pagesFor(roles).length;
    for (const role of roles) {
      expect(together).toBeGreaterThan(pagesFor([role]).length);
    }
  });

  it("give one Pengasuh the role of Ketua Program Studi too, of a program of their own", () => {
    const both = twoRoles.filter((a) => a.roles.includes("mentor"));
    expect(both).toHaveLength(1);
    expect(both[0]?.roles).toContain("head_of_program");
    expect(both[0]?.studyProgram).toBeTruthy();
  });
});

describe("the sample account of BAM - Kabid Sisfo", () => {
  it("is one, holding that role alone", () => {
    const sisfo = SAMPLE_ACCOUNTS.filter((a) =>
      a.roles.includes("bam_kabid_sisfo"),
    );
    expect(sisfo.map((a) => a.roles)).toEqual([["bam_kabid_sisfo"]]);
  });
});

describe("the sample accounts of BAM - Kerohanian", () => {
  it("are one for each of its four groups, holding that role alone", () => {
    const groups = SAMPLE_ACCOUNTS.filter((a) =>
      a.roles.some((role) => role.startsWith("bam_spiritual")),
    );
    expect(groups.map((a) => a.roles)).toEqual([
      ["bam_spiritual"],
      ["bam_spiritual_protestant"],
      ["bam_spiritual_catholic"],
      ["bam_spiritual_hindu_buddhist"],
    ]);
  });
});

describe("the sample room of BAM - Kordum", () => {
  it("is a room of every dorm that holds a resident, so each dorm with floor commanders has a Kordum", () => {
    const room = SAMPLE_ROOMS.find((one) => one.number === SAMPLE_KORDUM_ROOM);
    expect(room?.placed).toBeGreaterThan(0);
  });
});

describe("the sample PPKS activities", () => {
  it("spread over more than one semester, from 1 to 8", () => {
    const semesters = SAMPLE_PPKS_ACTIVITIES.map((a) => a.semester);
    expect(new Set(semesters).size).toBeGreaterThan(1);
    for (const semester of semesters) {
      expect(semester).toBeGreaterThanOrEqual(1);
      expect(semester).toBeLessThanOrEqual(8);
    }
  });

  it("come with two special or additional ones", () => {
    expect(SAMPLE_SPECIAL_ACTIVITIES.map((a) => a.name)).toEqual([
      "Pelatihan kepemimpinan organisasi mahasiswa",
      "Program mentor sebaya",
    ]);
  });

  it("aim only at indicators of their own values", () => {
    const all = [...SAMPLE_PPKS_ACTIVITIES, ...SAMPLE_SPECIAL_ACTIVITIES];
    for (const activity of all) {
      expect(activity.indicatorCodes.length).toBeGreaterThan(0);
      for (const code of activity.indicatorCodes) {
        expect(activity.valueKeys).toContain(code[0]);
        expect(code).toMatch(/^[MEDALI][1-4]$/);
      }
    }
  });
});

describe("the sample periods", () => {
  it("are the period of the day and the three before it, newest first", () => {
    expect(samplePeriods("2026-10-12")).toEqual([
      {
        startYear: 2026,
        term: "odd",
        startsOn: "2026-08-01",
        endsOn: "2027-01-31",
      },
      {
        startYear: 2025,
        term: "even",
        startsOn: "2026-02-01",
        endsOn: "2026-07-31",
      },
      {
        startYear: 2025,
        term: "odd",
        startsOn: "2025-08-01",
        endsOn: "2026-01-31",
      },
      {
        startYear: 2024,
        term: "even",
        startsOn: "2025-02-01",
        endsOn: "2025-07-31",
      },
    ]);
  });

  it.each([
    ["2027-01-31", 2026, "odd"],
    ["2027-02-01", 2026, "even"],
    ["2027-07-31", 2026, "even"],
    ["2027-08-01", 2027, "odd"],
  ])("put %s in the period of %i, %s", (day, startYear, term) => {
    const [running] = samplePeriods(day);
    expect(running).toMatchObject({ startYear, term });
    expect(running && running.startsOn <= day && day <= running.endsOn).toBe(
      true,
    );
  });
});

describe("the sample students", () => {
  function different<T>(values: T[]): number {
    return new Set(values).size;
  }

  it("are at least 60, each with their own 10-digit NIM and name", () => {
    expect(SAMPLE_STUDENTS.length).toBeGreaterThanOrEqual(60);
    for (const student of SAMPLE_STUDENTS) {
      expect(isNim(student.nim)).toBe(true);
    }
    const count = SAMPLE_STUDENTS.length;
    expect(different(SAMPLE_STUDENTS.map((s) => s.nim))).toBe(count);
    expect(different(SAMPLE_STUDENTS.map((s) => s.name))).toBe(count);
  });

  it("spread over several program studi, angkatan and both jalur", () => {
    expect(
      different(SAMPLE_STUDENTS.map((s) => s.studyProgram)),
    ).toBeGreaterThanOrEqual(5);
    expect(
      different(SAMPLE_STUDENTS.map((s) => s.cohortYear)),
    ).toBeGreaterThanOrEqual(3);
    expect(different(SAMPLE_STUDENTS.map((s) => s.entryPath))).toBe(2);
  });

  it("hold every kategori and all three statuses more than once", () => {
    for (const { field } of CATEGORIES) {
      const inCategory = SAMPLE_STUDENTS.filter((s) => s[field]);
      expect(inCategory.length).toBeGreaterThan(1);
    }
    for (const status of studentStatus.enumValues) {
      const withStatus = SAMPLE_STUDENTS.filter(
        (s) => (s.status ?? "active") === status,
      );
      expect(withStatus.length).toBeGreaterThan(1);
    }
  });

  it("each have an Agama, and hold every one of them", () => {
    for (const student of SAMPLE_STUDENTS) {
      expect(religion.enumValues).toContain(student.religion);
    }
    expect(different(SAMPLE_STUDENTS.map((s) => s.religion))).toBe(
      religion.enumValues.length,
    );
  });

  it("each have a made-up Tanggal lahir, not all the same", () => {
    for (const student of SAMPLE_STUDENTS) expectSampleBirthDate(student);
    expect(different(SAMPLE_STUDENTS.map((s) => s.birthDate))).toBeGreaterThan(
      10,
    );
  });

  it("each have a made-up Tempat lahir, not all the same", () => {
    for (const student of SAMPLE_STUDENTS) expectSampleBirthPlace(student);
    expect(different(SAMPLE_STUDENTS.map((s) => s.birthPlace))).toBeGreaterThan(
      5,
    );
  });

  it("name a listed provinsi, and an instansi asal only for Alih program", () => {
    for (const student of SAMPLE_STUDENTS) {
      expect(PROVINCES).toContain(student.province);
      if (student.entryPath === "transfer") {
        expect(ORIGIN_AGENCIES).toContain(student.originAgency);
      } else {
        expect(student.originAgency).toBeUndefined();
      }
    }
  });
});

describe("the sample students of a first year", () => {
  const firstYears = sampleFirstYears(2026);
  const placed = SAMPLE_ROOMS.reduce((sum, room) => sum + room.placed, 0);

  const [running] = samplePeriods(campusDay());

  /**
   * The residents of a dorm in the running period: the first years of
   * that period and the older sample students, as the sample data command
   * adds them.
   */
  function residentsOf(dorm: DormId) {
    if (!running) throw new Error("There are no sample periods.");
    const everyone = [
      ...SAMPLE_STUDENTS,
      ...sampleFirstYears(running.startYear),
    ];
    return everyone.filter((student) => {
      const facts = {
        status: student.status ?? ("active" as const),
        entryPath: student.entryPath,
        sex: student.sex,
        isInternational: student.isInternational ?? false,
        isSeedling: student.isSeedling ?? false,
      };
      const semester = studentSemester(student.cohortYear, running);
      return dormOf(facts, semester, null, null) === dorm;
    });
  }

  it("each have their own 10-digit NIM and name, used by no other sample", () => {
    const everyone = [...SAMPLE_STUDENTS, ...firstYears];
    for (const student of firstYears) {
      expect(isNim(student.nim)).toBe(true);
    }
    expect(new Set(everyone.map((s) => s.nim)).size).toBe(everyone.length);
    expect(new Set(everyone.map((s) => s.name)).size).toBe(everyone.length);
  });

  it("are all of the angkatan asked for, on the Reguler jalur", () => {
    for (const student of firstYears) {
      expect(student.cohortYear).toBe(2026);
      expect(student.entryPath).toBe("regular");
      expect(PROVINCES).toContain(student.province);
    }
  });

  it("each have an Agama, and hold every one of them", () => {
    for (const student of firstYears) {
      expect(religion.enumValues).toContain(student.religion);
    }
    const held = new Set(firstYears.map((s) => s.religion));
    expect(held.size).toBe(religion.enumValues.length);
  });

  it("each have a made-up Tanggal lahir", () => {
    for (const student of firstYears) expectSampleBirthDate(student);
  });

  it("each have a made-up Tempat lahir", () => {
    for (const student of firstYears) expectSampleBirthPlace(student);
  });

  it.each(DORM_IDS)(
    "leave residents of %s without a room, with the older students",
    (dorm) => {
      expect(residentsOf(dorm).length).toBeGreaterThan(placed);
    },
  );

  it("put their Internasional and Pembibitan men in Dana Rakca and women in Cipta Bakti", () => {
    if (!running) throw new Error("There are no sample periods.");
    const special = sampleFirstYears(running.startYear).filter(
      (student) => student.isInternational || student.isSeedling,
    );
    const men = special.filter((student) => student.sex === "male");
    const women = special.filter((student) => student.sex === "female");
    expect(men.length).toBeGreaterThan(0);
    expect(women.length).toBeGreaterThan(0);
    const nimsOf = (dorm: DormId) =>
      residentsOf(dorm).map((student) => student.nim);
    for (const man of men) expect(nimsOf("dana_rakca")).toContain(man.nim);
    for (const woman of women) {
      expect(nimsOf("cipta_bakti")).toContain(woman.nim);
    }
  });

  it("leave more than 60 residents of one dorm without a room", () => {
    expect(residentsOf("cipta_bakti").length - placed).toBeGreaterThan(60);
  });

  it.each(["dana_rakca", "cipta_bakti"] as const)(
    "leave enough residents of %s without a room to fill its floor commander rooms",
    (dorm) => {
      const residents = residentsOf(dorm);
      const taken = new Set(
        samplePlaces(residents.map((one) => one.nim)).map((one) => one.nim),
      );
      const unplaced = residents
        .filter((one) => !taken.has(one.nim))
        .map((one) => ({ nim: one.nim, isMuslim: one.religion === "islam" }));

      expect(() => sampleCommanderPlaces(dorm, unplaced)).not.toThrow();
    },
  );
});

describe("samplePlaces", () => {
  it("puts the first residents in NIM order into the rooms", () => {
    const [first, second] = SAMPLE_ROOMS;
    const nims = ["9900261009", "9900261003", "9900261001", "9900261002"];

    const places = samplePlaces(nims);

    expect(first?.placed).toBe(2);
    expect(places.slice(0, 3)).toEqual([
      { roomNumber: first?.number, nim: "9900261001" },
      { roomNumber: first?.number, nim: "9900261002" },
      { roomNumber: second?.number, nim: "9900261003" },
    ]);
  });

  it("never puts more residents in a room than it holds", () => {
    for (const room of SAMPLE_ROOMS) {
      expect(room.placed).toBeLessThanOrEqual(room.capacity);
    }
  });

  it("places nobody when a dorm has no residents", () => {
    expect(samplePlaces([])).toEqual([]);
  });
});

describe("the sample kakak pendamping", () => {
  const [running] = samplePeriods(campusDay());

  function studentOf(nim: string) {
    const student = SAMPLE_STUDENTS.find((one) => one.nim === nim);
    if (!student) throw new Error(`No sample student has the NIM ${nim}.`);
    return student;
  }

  it("are two active ones and one who is not", () => {
    const active = SAMPLE_COMPANIONS.filter((companion) => companion.isActive);
    expect(active).toHaveLength(2);
    expect(SAMPLE_COMPANIONS).toHaveLength(3);
  });

  it("are each a different active student who lives in no dorm by the usual rule", () => {
    if (!running) throw new Error("There are no sample periods.");
    const nims = SAMPLE_COMPANIONS.map((companion) => companion.nim);
    expect(new Set(nims).size).toBe(nims.length);
    for (const nim of nims) {
      const student = studentOf(nim);
      const facts = {
        status: student.status ?? ("active" as const),
        entryPath: student.entryPath,
        sex: student.sex,
        isInternational: student.isInternational ?? false,
        isSeedling: student.isSeedling ?? false,
      };
      expect(facts.status).toBe("active");
      const semester = studentSemester(student.cohortYear, running);
      expect(dormOf(facts, semester, null, null)).toBe(null);
    }
  });

  it("are each of the dorm that fits their jenis kelamin", () => {
    for (const companion of SAMPLE_COMPANIONS) {
      expect(companion.dorm).toBe(
        companionDormOf(studentOf(companion.nim).sex),
      );
    }
  });
});

describe("the sample floor commander rooms", () => {
  it.each(["dana_rakca", "cipta_bakti"] as const)(
    "give %s each start room, and the room after it on the same floor",
    (dorm) => {
      const rooms = sampleCommanderRooms(dorm);
      const commanders = rooms.filter((room) =>
        COMMANDER_ROOMS[dorm].includes(room.number),
      );
      expect(rooms.map((room) => room.number)).toEqual(
        COMMANDER_ROOMS[dorm].flatMap((number) => [number, roomAfter(number)]),
      );

      expect(commanders.map((room) => room.number)).toEqual([
        ...COMMANDER_ROOMS[dorm],
      ]);
      for (const room of rooms) {
        expect(room.floor).toBe(floorOfRoom(room.number));
        expect(room.placed).toBeLessThanOrEqual(room.capacity);
      }
      const taken = [...SAMPLE_ROOMS, ...rooms].map((room) => room.number);
      expect(new Set(taken).size).toBe(taken.length);
    },
  );

  it("put a Muslim resident in each start room, and a Muslim one and one of another Agama in the room after it", () => {
    const residents = Array.from({ length: 40 }, (_, place) => ({
      nim: `99002610${String(place).padStart(2, "0")}`,
      isMuslim: place % 2 === 0,
    }));
    const muslims = new Set(
      residents.filter((one) => one.isMuslim).map((one) => one.nim),
    );

    const places = sampleCommanderPlaces("dana_rakca", residents);

    for (const number of COMMANDER_ROOMS.dana_rakca) {
      const inRoom = places.filter((place) => place.roomNumber === number);
      expect(inRoom).toHaveLength(1);
      expect(muslims.has(inRoom[0]?.nim ?? "")).toBe(true);
      const beside = places.filter(
        (place) => place.roomNumber === roomAfter(number),
      );
      expect(beside.map((place) => muslims.has(place.nim))).toEqual([
        true,
        false,
      ]);
    }
  });

  it("refuse to fill them from too few residents", () => {
    expect(() => sampleCommanderPlaces("cipta_bakti", [])).toThrow();
  });

  it.each(["dana_rakca", "cipta_bakti"] as const)(
    "move the commander of each floor of %s to the room after the start room on the next day",
    (dorm) => {
      const rooms = [...SAMPLE_ROOMS, ...sampleCommanderRooms(dorm)];
      for (const start of COMMANDER_ROOMS[dorm]) {
        const lived = rooms.filter(
          (room) => room.placed > 0 && room.floor === floorOfRoom(start),
        );
        const numbers = lived.map((room) => room.number);
        const fixed = { day: ROTATION_START, room: start };

        expect(rotatedRoom(fixed, numbers, ROTATION_START)).toBe(start);
        expect(rotatedRoom(fixed, numbers, "2026-11-27")).toBe(
          roomAfter(start),
        );
      }
    },
  );
});
