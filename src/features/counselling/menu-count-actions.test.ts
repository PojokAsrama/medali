import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { closeCaseAction, reopenCaseAction } from "./case-actions";
import { askConsentAction, recordPaperConsentAction } from "./consent-actions";
import {
  approveScheduleAction,
  markScheduleDoneAction,
  markScheduleMissedAction,
  proposeScheduleAction,
  rescheduleScheduleAction,
  setScheduleTimeAction,
} from "./schedule-actions";

const answered = vi.hoisted(() => ({
  outcome: { kind: "kept" } as { kind: string },
  drawnAgain: [] as string[][],
}));

const COUNSELLOR: AccountForAccess = {
  id: "00000000-0000-4000-8000-0000005e0324",
  roles: ["counsellor"],
  studyProgramId: null,
  studentId: null,
};

const SENT = { day: "", hour: "", way: "", message: "" };

vi.mock("next/cache", () => ({
  revalidatePath: (...sent: string[]) => answered.drawnAgain.push(sent),
}));
vi.mock("@/auth/current-account", () => ({
  currentAccount: async () => COUNSELLOR,
}));
vi.mock("@/db/database", () => ({ database: () => null }));
vi.mock("./change-case", () => ({ changeCase: async () => answered.outcome }));
vi.mock("./change-consent", () => ({
  changeConsentAsCounsellor: async () => answered.outcome,
}));
vi.mock("./change-schedule", () => ({
  markScheduleDone: async () => answered.outcome,
  markScheduleMissed: async () => answered.outcome,
  rescheduleSchedule: async () => answered.outcome,
}));
vi.mock("./move-schedule", () => ({
  approveSchedule: async () => answered.outcome,
  proposeSchedule: async () => answered.outcome,
}));
vi.mock("./set-schedule-time", () => ({
  setScheduleTime: async () => answered.outcome,
}));

const CONSENT_PRESSES = {
  "Kirim permintaan persetujuan": () => askConsentAction("id", "version"),
  "Catat form tertulis": () => recordPaperConsentAction("id", "version"),
};

const PRESSES = {
  ...CONSENT_PRESSES,
  "Setujui waktu ini": () => approveScheduleAction("id", "version"),
  "Usulkan waktu lain": () => proposeScheduleAction("id", "version", SENT),
  "Tetapkan jadwal": () => setScheduleTimeAction("id", "version", SENT),
  "Ubah jadwal": () => rescheduleScheduleAction("id", "version", SENT),
  "Tandai selesai": () => markScheduleDoneAction("id", "version"),
  "Tidak hadir": () => markScheduleMissedAction("id", "version"),
  "Tutup sesi": () => closeCaseAction("id"),
  "Buka kembali": () => reopenCaseAction("id"),
};

beforeEach(() => {
  answered.outcome = { kind: "kept" };
  answered.drawnAgain = [];
});

describe("the number beside Konseling after a press of Konselor", () => {
  it.each(Object.entries(PRESSES))(
    "follows %s, as every page is drawn again",
    async (_words, press) => {
      expect(await press()).toBe(answered.outcome);
      expect(answered.drawnAgain).toEqual([["/", "layout"]]);
    },
  );

  it.each(Object.entries(CONSENT_PRESSES))(
    "stays when %s is refused",
    async (_words, press) => {
      answered.outcome = { kind: "refused" };
      expect(await press()).toBe(answered.outcome);
      expect(answered.drawnAgain).toEqual([]);
    },
  );
});
