import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";

/** When a kind is sent every day, in campus time. */
export interface SendTime {
  /** The hour and minute, such as 21:00. */
  at: string;
  /** For how many hours it is still worth sending. */
  lastsHours: number;
}

/** A kind that is to be sent now. */
export interface Due {
  /** The day it belongs to: the one its hour came on. */
  day: string;
  /** From this moment on it is not sent any more. */
  staleAt: Date;
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * Whether a kind is to be sent at a moment: its hour has come, today or
 * the evening before, and it is not stale yet. So one missed while the
 * app was starting again is still sent.
 */
export function dueAt({ at, lastsHours }: SendTime, now: Date): Due | null {
  const today = campusDay(now);
  for (const day of [today, daysAfter(today, -1)]) {
    const from = new Date(`${day}T${at}:00+07:00`);
    const staleAt = new Date(from.getTime() + lastsHours * HOUR_MS);
    if (from <= now && now < staleAt) return { day, staleAt };
  }
  return null;
}
