import type { Parsed } from "@/parsed";
import { JUMP_MAX } from "./cleaning-ids";
import {
  JUMP_REFUSED,
  ROLLING_DAY_REFUSED,
  ROLLING_WAY_REFUSED,
} from "./cleaning-messages";
import type { Rolling } from "./cleaning-rolling";

/** What "Simpan perpindahan" sends, not trusted. */
export interface SentRolling {
  dorm: string;
  /** "daily", or the day of the week as a number, 0 for Minggu. */
  moves: string;
  /** "forward" or "backward". */
  way: string;
  /** How many rooms, or empty for the usual jump. */
  jump: string;
}

const DAYS = ["0", "1", "2", "3", "4", "5", "6"];

function parseJump(sent: string): number | null | undefined {
  if (sent === "") return null;
  const jump = /^[0-9]{1,2}$/.test(sent) ? Number(sent) : 0;
  return jump >= 1 && jump <= JUMP_MAX ? jump : undefined;
}

export function parseRolling(sent: Omit<SentRolling, "dorm">): Parsed<Rolling> {
  if (sent.moves !== "daily" && !DAYS.includes(sent.moves)) {
    return ROLLING_DAY_REFUSED;
  }
  if (sent.way !== "forward" && sent.way !== "backward") {
    return ROLLING_WAY_REFUSED;
  }
  const jump = parseJump(sent.jump);
  if (jump === undefined) return JUMP_REFUSED;
  return {
    ok: true,
    value: {
      weekday: sent.moves === "daily" ? null : Number(sent.moves),
      backward: sent.way === "backward",
      jump,
    },
  };
}
