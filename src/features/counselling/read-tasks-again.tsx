"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The reading of "Tugas Saya" this browser showed last. */
let lastShown: string | null = null;

/** Keeps that this reading was shown, also one that came from reading again. */
export function rememberShown(readAt: string): void {
  lastShown = readAt;
}

/**
 * Whether the browser already showed this reading: it kept the page and
 * came back to it, so what was dealt with meanwhile is still listed.
 */
export function wasShown(readAt: string): boolean {
  return lastShown === readAt;
}

/** Reads "Tugas Saya" again when the browser's Back brings an old one. */
export function ReadTasksAgain({ readAt }: { readAt: string }) {
  const router = useRouter();
  // Only on arriving, and before this reading is remembered below.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `readAt` must not start another reading.
  useEffect(() => {
    if (wasShown(readAt)) router.refresh();
  }, []);
  useEffect(() => rememberShown(readAt), [readAt]);
  return null;
}
