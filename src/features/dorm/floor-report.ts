import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import type { CommanderDorm } from "@/dorms/floor-commanders";
import type { Participant } from "./count-view";
import { floorNumbers, floorRooms } from "./floor-attendance-view";
import {
  countsAsPresent,
  type FloorChoice,
  type FloorChoices,
  isExcused,
} from "./floor-choices";

/*
 * The text of the apel report, in the format of the BAM report. It never
 * says Haid or Mandi wajib: both are written Izin, whoever reads it.
 */

/** What approved leave says of a resident who is not there. */
export type LeaveReason = "sick" | "leave";

export type LeaveReasons = ReadonlyMap<string, LeaveReason>;

/** Who makes a report, and when. */
export interface ReportMaker {
  name: string;
  /** The dorm of BAM - Kordum, who reports as its Koordinator Umum. */
  coordinatorOf: CommanderDorm | null;
  moment: Date;
}

const WEEKDAY_DATE = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

/** Why a resident who is not there is missing: Sakit, Izin or Tidak hadir. */
export function missingWords(
  choice: FloorChoice | undefined,
  leave: LeaveReason | undefined,
): string {
  // Before the leave: a Haid or Mandi wajib must read as any other Izin.
  if (isExcused(choice)) return "Izin";
  if (leave === "sick") return "Sakit";
  return leave === "leave" ? "Izin" : "Tidak hadir";
}

function headLines(title: string, moment: Date): string[] {
  const day = WEEKDAY_DATE.format(new Date(`${campusDay(moment)}T12:00+07:00`));
  const time = campusTime(moment).replace(":", ".");
  return [title, `${day}, ${time} WIB`, ""];
}

function coordinatorWords(dorm: CommanderDorm): string {
  return `Koordinator Umum ${DORM_SHORT_NAMES[dorm]}`;
}

/** The residents of a floor at an activity, as a report counts them. */
export interface ReportedFloor {
  residents: Participant[];
  choices: FloorChoices;
}

function missingLines(
  { residents, choices }: ReportedFloor,
  leaves: LeaveReasons,
): string[] {
  const inRoomOrder = floorRooms(residents).flatMap((room) => room.residents);
  const missing = inRoomOrder.filter(({ id }) => !countsAsPresent(choices[id]));
  if (missing.length === 0) return ["Keterangan: nihil"];
  const lines = missing.map(
    ({ id, name }, index) =>
      `${index + 1}. ${name} - ${missingWords(choices[id], leaves.get(id))}`,
  );
  return ["Keterangan:", ...lines];
}

function lateCount({ residents, choices }: ReportedFloor): number {
  return residents.filter(({ id }) => choices[id] === "late").length;
}

/** One floor in "Laporan akumulasi"; null while it is not filled. */
export interface RecapFloor {
  floor: number;
  reported: ReportedFloor | null;
}

export interface RecapDorm {
  dorm: CommanderDorm;
  floors: RecapFloor[];
}

interface Sum {
  total: number;
  present: number;
  missing: number;
  late: number;
  unfilled: number;
}

const NOTHING: Sum = {
  total: 0,
  present: 0,
  missing: 0,
  late: 0,
  unfilled: 0,
};

function sumOf(reported: ReportedFloor | null): Sum {
  if (reported === null) return { ...NOTHING, unfilled: 1 };
  const numbers = floorNumbers(reported.residents, reported.choices);
  return { ...NOTHING, ...numbers, late: lateCount(reported) };
}

function added(sums: Sum[]): Sum {
  const whole = { ...NOTHING };
  for (const sum of sums) {
    whole.total += sum.total;
    whole.present += sum.present;
    whole.missing += sum.missing;
    whole.late += sum.late;
    whole.unfilled += sum.unfilled;
  }
  return whole;
}

function sumWords({ total, present, missing, late }: Sum): string {
  const words = `Jumlah ${total}, Kurang ${missing}, Hadir ${present}`;
  return late > 0 ? `${words}, Telat (${late})` : words;
}

function totalLine(name: string, sum: Sum): string {
  const line = `Total ${name}: ${sumWords(sum)}`;
  return sum.unfilled > 0
    ? `${line} (${sum.unfilled} lantai belum diisi)`
    : line;
}

function dormLines({ dorm, floors }: RecapDorm): string[] {
  const lines = floors.map(({ floor, reported }) => {
    const words = reported === null ? "Belum diisi" : sumWords(sumOf(reported));
    return `Lantai ${floor}: ${words}`;
  });
  const sum = added(floors.map(({ reported }) => sumOf(reported)));
  const name = DORM_SHORT_NAMES[dorm];
  return ["", name, ...lines, totalLine(name, sum)];
}

/**
 * "Laporan akumulasi": one line per floor of each dorm with its total,
 * and the total of the asrama when both dorms are in it. A floor not
 * filled yet is left out of the totals, which say so.
 */
export function recapReportText(
  activityName: string,
  maker: ReportMaker,
  dorms: RecapDorm[],
): string {
  const as =
    maker.coordinatorOf === null
      ? ""
      : `, ${coordinatorWords(maker.coordinatorOf)}`;
  const floors = dorms.flatMap((dorm) => dorm.floors);
  const whole = added(floors.map(({ reported }) => sumOf(reported)));
  return [
    ...headLines(`Laporan akumulasi ${activityName}`, maker.moment),
    `Izin lapor, saya ${maker.name}${as}`,
    ...dorms.flatMap(dormLines),
    ...(dorms.length > 1 ? ["", totalLine("asrama", whole)] : []),
  ].join("\n");
}

/** "Laporan" of one floor. */
export function floorReportText(
  activityName: string,
  maker: ReportMaker,
  floor: number,
  reported: ReportedFloor,
  leaves: LeaveReasons,
): string {
  const { total, present, missing } = floorNumbers(
    reported.residents,
    reported.choices,
  );
  const as =
    maker.coordinatorOf === null
      ? `Komandan Lantai ${floor}`
      : coordinatorWords(maker.coordinatorOf);
  const late = lateCount(reported);
  return [
    ...headLines(`Laporan ${activityName}`, maker.moment),
    `Izin lapor, saya ${maker.name}, ${as}`,
    `Jumlah: ${total}`,
    `Kurang: ${missing}`,
    `Hadir: ${present}`,
    ...(late > 0 ? [`Telat (${late})`] : []),
    ...missingLines(reported, leaves),
  ].join("\n");
}
