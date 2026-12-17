// Sample Tahun akademik of this file: 7733 to 7733.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormCleaningProofHours } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { PROOF_HOURS_NOT_ALLOWED, proofHoursSaved } from "./cleaning-messages";
import { DEFAULT_PROOF_HOURS } from "./cleaning-proof-hours";
import {
  readDormProofHours,
  readProofHours,
  readProofHoursOn,
  setProofHours,
} from "./cleaning-proof-hours-store";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/*
 * The days here are of 7733, used by no other file of checks: two checks
 * that set the hours of the same dorm on the same day wait for each other.
 */
const DORM = "dana_rakca";
const TODAY = "7733-10-12";
const TOMORROW = "7733-10-13";
const SENT = {
  dorm: DORM,
  opensAt: "04.30",
  onTimeUntil: "05:30",
  closesAt: "08:00",
};
const SET = { opensAt: "04:30", onTimeUntil: "05:30", closesAt: "08:00" };

function setter(db: Database, roles: RoleId[], name: string) {
  return addTestActor(db, `${name} Uji Jam Bukti`, roles);
}

function rowsOf(db: Database) {
  return db
    .select()
    .from(dormCleaningProofHours)
    .where(eq(dormCleaningProofHours.dorm, DORM));
}

describe("setProofHours", () => {
  it("lets BAM - BPHK set the hours of a dorm from the next day, so today keeps its own", async () => {
    await inTestDatabase(async (db) => {
      const bphk = await setter(db, ["bam_bphk"], "BPHK");

      const saved = await setProofHours(db, bphk, SENT, TODAY);

      expect(saved).toEqual({ ok: true, value: proofHoursSaved(TOMORROW) });
      expect(proofHoursSaved(TOMORROW)).toBe(
        "Berlaku mulai besok, Selasa, 13 Okt 7733.",
      );
      expect(await readProofHours(db, DORM, TODAY)).toEqual(
        DEFAULT_PROOF_HOURS,
      );
      expect(await readProofHours(db, DORM, TOMORROW)).toEqual(SET);
      expect(await readProofHours(db, "cipta_bakti", TOMORROW)).toEqual(
        DEFAULT_PROOF_HOURS,
      );
    });
  });

  it("lets BAM - Kabid Sisfo set them, and a second save for the same day replaces the first", async () => {
    await inTestDatabase(async (db) => {
      const sisfo = await setter(db, ["bam_kabid_sisfo"], "Sisfo");
      await setProofHours(db, sisfo, SENT, TODAY);

      const saved = await setProofHours(
        db,
        sisfo,
        { ...SENT, closesAt: "09:30" },
        TODAY,
      );

      expect(saved.ok).toBe(true);
      const rows = await rowsOf(db);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        startsOn: TOMORROW,
        closesAt: "09:30:00",
        setBy: sisfo.id,
      });
    });
  });

  it.each([["dorm_manager"], ["bam_household"], ["student"]] as const)(
    "refuses %s, and saves nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        const other = await setter(db, [role], "Lain");

        expect(await setProofHours(db, other, SENT, TODAY)).toEqual(
          PROOF_HOURS_NOT_ALLOWED,
        );
        expect(await rowsOf(db)).toEqual([]);
      });
    },
  );

  it("refuses hours out of order or an unknown dorm, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      const bphk = await setter(db, ["bam_bphk"], "BPHK Salah");

      const late = await setProofHours(
        db,
        bphk,
        { ...SENT, onTimeUntil: "04:00" },
        TODAY,
      );
      const nowhere = await setProofHours(
        db,
        bphk,
        { ...SENT, dorm: "asrama_lain" },
        TODAY,
      );

      expect(late).toEqual({
        ok: false,
        error: "Batas tepat waktu harus setelah jam buka.",
      });
      expect(nowhere.ok).toBe(false);
      expect(await rowsOf(db)).toEqual([]);
    });
  });
});

describe("reading the hours", () => {
  it("gives each day the hours that start latest on or before it, and lists those to come", async () => {
    await inTestDatabase(async (db) => {
      const bphk = await setter(db, ["bam_bphk"], "BPHK Riwayat");
      const set = { dorm: DORM, setBy: bphk.id } as const;
      await db.insert(dormCleaningProofHours).values([
        { ...set, startsOn: "7733-10-01", ...SET },
        {
          ...set,
          startsOn: "7733-10-20",
          opensAt: "06:00",
          onTimeUntil: "06:30",
          closesAt: "10:00",
        },
      ]);
      const later = {
        opensAt: "06:00",
        onTimeUntil: "06:30",
        closesAt: "10:00",
      };

      expect(await readProofHours(db, DORM, "7733-09-30")).toEqual(
        DEFAULT_PROOF_HOURS,
      );
      expect(await readProofHours(db, DORM, "7733-10-01")).toEqual(SET);
      expect(await readProofHours(db, DORM, "7733-10-19")).toEqual(SET);
      expect(await readProofHours(db, DORM, "7733-10-25")).toEqual(later);
      const both = await readProofHoursOn(
        db,
        [DORM, "cipta_bakti"],
        "7733-10-10",
      );
      expect(both.get(DORM)).toEqual(SET);
      expect(both.get("cipta_bakti")).toEqual(DEFAULT_PROOF_HOURS);
      expect(await readDormProofHours(db, [DORM], "7733-10-10")).toEqual([
        {
          dorm: DORM,
          current: SET,
          upcoming: [{ startsOn: "7733-10-20", ...later }],
        },
      ]);
    });
  });
});
