"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The reading of "Tugas Saya" this browser showed last. */
let lastShown: string | null = null;

/**
 * Whether the browser shows a reading it already showed: it kept the
 * page and came back to it, so what was dealt with meanwhile is still
 * listed.
 */
export function isShownAgain(readAt: string): boolean {
  const shownBefore = lastShown === readAt;
  lastShown = readAt;
  return shownBefore;
}

/** Reads "Tugas Saya" again when the browser's Back brings an old one. */
export function ReadTasksAgain({ readAt }: { readAt: string }) {
  const router = useRouter();
  // Only on arriving: reading again gives a new `readAt`, which must not
  // start another reading.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  useEffect(() => {
    if (isShownAgain(readAt)) router.refresh();
  }, []);
  return null;
}
