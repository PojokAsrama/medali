// Sample Tahun akademik of this file: those of the app's sample data.
import { eq, isNotNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import { sampleDormLeaves, sampleReturns } from "./sample-dorm-leaves";
import {
  accountRoles,
  dormDepartureReports,
  dormLeaveRecommendations,
  dormLeaves,
  dormReturnReports,
  dormViolations,
} from "./schema";
import { fillWithSampleData } from "./seed";
import { sampleAttachmentParts } from "./seed-leave-attachments";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at
// once, and it waits behind other checks that write the same tables.
describe("the sample dorm leave requests", { timeout: 20_000 }, () => {
  it("are all added, sent before now, with every decision made by the sample Pengelola Asrama", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();

      const [manager] = await db
        .select({ id: accountRoles.accountId })
        .from(accountRoles)
        .where(eq(accountRoles.role, "dorm_manager"));
      const kept = await db.select().from(dormLeaves);
      const decided = await db
        .select()
        .from(dormLeaves)
        .where(isNotNull(dormLeaves.decidedBy));

      const sampleCount =
        sampleDormLeaves("2026-10-14").length + sampleReturns(now).length;
      expect(kept).toHaveLength(sampleCount);
      for (const leave of kept) {
        expect(leave.sentAt.getTime()).toBeLessThanOrEqual(now.getTime());
      }
      expect(decided.length).toBeGreaterThan(0);
      for (const leave of decided) {
        expect(leave.decidedBy).toBe(manager?.id);
        expect(leave.decidedAt?.getTime()).toBeLessThanOrEqual(now.getTime());
      }
    });
  });

  it("have reports of a return checked by the sample BAM - BPHK and Pengelola Asrama, with no photo until the sample photos command", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();

      const roles = await db
        .select({ accountId: accountRoles.accountId, role: accountRoles.role })
        .from(accountRoles);
      const bam = roles
        .filter(
          (each) => each.role === "bam_bphk" || each.role === "bam_compliance",
        )
        .map((each) => each.accountId);
      const manager = roles.find((each) => each.role === "dorm_manager");
      const reports = await db.select().from(dormReturnReports);

      expect(reports.length).toBeGreaterThan(0);
      for (const report of reports) {
        expect(report.photoKey).toBeNull();
        expect(report.sentAt.getTime()).toBeLessThanOrEqual(now.getTime());
        if (report.verifiedBy !== null)
          expect(bam).toContain(report.verifiedBy);
        if (report.validatedBy !== null) {
          expect(report.validatedBy).toBe(manager?.accountId);
        }
      }
    });
  });

  it("have one report rejected by the sample BAM - KI, its resident on Pengumuman pelanggaran with Klarifikasi ke BAM", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();

      const [ki] = await db
        .select({ id: accountRoles.accountId })
        .from(accountRoles)
        .where(eq(accountRoles.role, "bam_compliance"));
      const rejected = await db
        .select({
          studentId: dormLeaves.studentId,
          sentAt: dormReturnReports.sentAt,
          verifyNote: dormReturnReports.verifyNote,
        })
        .from(dormReturnReports)
        .innerJoin(dormLeaves, eq(dormLeaves.id, dormReturnReports.leaveId))
        .where(eq(dormReturnReports.verifiedBy, ki?.id ?? ""));
      const clarifications = await db
        .select()
        .from(dormViolations)
        .where(eq(dormViolations.punishment, "bam_clarification"));

      expect(rejected).toHaveLength(1);
      expect(clarifications).toHaveLength(1);
      const [report] = rejected;
      const [violation] = clarifications;
      expect(violation).toMatchObject({
        studentId: report?.studentId,
        day: campusDay(report?.sentAt ?? now),
        reason: `Laporan kembali ditolak: ${report?.verifyNote}`,
        enteredBy: ki?.id,
        cancelledAt: null,
      });
      expect(violation?.announcedAt.getTime()).toBeLessThanOrEqual(
        now.getTime(),
      );
    });
  });

  it("have reports of leaving the dorm, after the start and before now, before each report of a return, one with no report of a return yet, with no photo until the sample photos command", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();

      const leaves = await db.select().from(dormLeaves);
      const departures = await db.select().from(dormDepartureReports);
      const reports = await db.select().from(dormReturnReports);

      expect(departures.length).toBeGreaterThan(0);
      const hasNoReturnReport = (leaveId: string) =>
        !reports.some((report) => report.leaveId === leaveId);
      expect(
        departures.some((departure) => hasNoReturnReport(departure.leaveId)),
      ).toBe(true);
      for (const departure of departures) {
        const leave = leaves.find((each) => each.id === departure.leaveId);
        expect(departure.photoKey).toBeNull();
        expect(departure.sentAt.getTime()).toBeLessThanOrEqual(now.getTime());
        expect(departure.sentAt.getTime()).toBeGreaterThanOrEqual(
          leave?.startsAt.getTime() ?? Number.POSITIVE_INFINITY,
        );
      }
      for (const report of reports) {
        const departure = departures.find(
          (each) => each.leaveId === report.leaveId,
        );
        expect(departure?.sentAt.getTime()).toBeLessThan(
          report.sentAt.getTime(),
        );
      }
    });
  });

  it("name the sample picture on the requests around today and on none of those out or back, with no picture kept until the sample photos command", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const kept = await db.select().from(dormLeaves);

      const named = kept.filter((leave) => leave.fileName !== null);
      expect(named).toHaveLength(sampleDormLeaves("2026-10-14").length);
      for (const leave of named) {
        expect(leave).toMatchObject(sampleAttachmentParts());
        expect(leave.fileKey).toBeNull();
      }
    });
  });

  it("have a few waiting requests recommended by the sample BAM - KI, and one sick leave by BAM - Kesehatan, after each was sent and before now", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();

      const roles = await db
        .select({ id: accountRoles.accountId, role: accountRoles.role })
        .from(accountRoles);
      const compliance = roles.find((each) => each.role === "bam_compliance");
      const health = roles.find((each) => each.role === "bam_health");
      const kept = await db
        .select({
          recommendation: dormLeaveRecommendations,
          leave: dormLeaves,
        })
        .from(dormLeaveRecommendations)
        .innerJoin(
          dormLeaves,
          eq(dormLeaves.id, dormLeaveRecommendations.leaveId),
        );

      const byCompliance = kept.filter(
        (each) => each.recommendation.reviewer === "compliance",
      );
      const byHealth = kept.filter(
        (each) => each.recommendation.reviewer === "health",
      );
      expect(byCompliance.length).toBeGreaterThanOrEqual(2);
      expect(byHealth).toHaveLength(1);
      for (const { recommendation } of byCompliance) {
        expect(recommendation.recommendedBy).toBe(compliance?.id);
      }
      for (const { recommendation, leave } of byHealth) {
        expect(recommendation.recommendedBy).toBe(health?.id);
        expect(leave).toMatchObject({ kind: "special", specialReason: "sick" });
      }
      for (const { recommendation, leave } of kept) {
        expect(leave.status).toBe("submitted");
        const at = recommendation.recommendedAt.getTime();
        expect(at).toBeGreaterThan(leave.sentAt.getTime());
        expect(at).toBeLessThanOrEqual(now.getTime());
      }
    });
  });
});
