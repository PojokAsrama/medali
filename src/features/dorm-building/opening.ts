import { BUILDING_HEIGHT, FLOOR_HEIGHT, TOP_FLOOR } from "./floor-plan";

/*
 * How the building opens, from 0, seen from outside, to 1, with all its
 * floors standing: the shell lifts off first, and a sheet of light then
 * raises the floors from the ground up.
 */

const SHELL_GONE = 0.45;
const SCAN_STARTS = 0.18;
const LIFT = 16;
const FAINT = 0.07;

export function within01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function shellAt(opened: number): { height: number; solid: number } {
  const lifted = within01(opened / SHELL_GONE);
  return { height: lifted ** 2.4 * LIFT, solid: 1 - lifted };
}

/** How far the sheet of light is, from 0 to 1, and how high it hangs. */
export function scanAt(opened: number): { done: number; height: number } {
  const done = within01((opened - SCAN_STARTS) / (1 - SCAN_STARTS));
  return { done, height: done * (BUILDING_HEIGHT + 0.4) };
}

/** How much of a floor stands: its lines come before its rooms. */
export function floorAt(base: number, scanHeight: number) {
  const risen = within01((scanHeight - base) / (FLOOR_HEIGHT * 0.9));
  return {
    isShown: risen > 0.01,
    lines: within01(risen * 2.6),
    rooms: within01(risen * 1.7 - 0.55),
  };
}

/** The floors above the chosen one turn faint once the building is open. */
export function clearnessOf(
  floor: number,
  chosen: number,
  opened: number,
): number {
  return opened > 0.99 && floor > chosen ? FAINT : 1;
}

/** The floor the sheet of light is raising. */
export function risingFloor(scanHeight: number): number {
  const floor = Math.ceil(scanHeight / FLOOR_HEIGHT);
  return Math.min(TOP_FLOOR, Math.max(1, floor));
}

/** The next value of `opened` after some seconds on its way to `target`. */
export function openedAfter(
  opened: number,
  target: number,
  seconds: number,
): number {
  const step = seconds / 2.4;
  if (Math.abs(target - opened) <= step) return target;
  return opened + Math.sign(target - opened) * step;
}
