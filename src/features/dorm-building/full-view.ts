"use client";

import { type RefObject, useEffect, useState } from "react";

/**
 * The full screen of a part of the page. Where the browser has none, as
 * on an iPhone, the part still covers the whole page, and Escape or the
 * same button brings it back.
 */
export function useFullView(part: RefObject<HTMLElement | null>) {
  const [isFull, setFull] = useState(false);

  useEffect(() => {
    if (!isFull) return;
    const leave = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    const leaveByKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFull(false);
    };
    document.addEventListener("fullscreenchange", leave);
    document.addEventListener("keydown", leaveByKey);
    return () => {
      document.removeEventListener("fullscreenchange", leave);
      document.removeEventListener("keydown", leaveByKey);
    };
  }, [isFull]);

  function toggle() {
    setFull(!isFull);
    if (isFull) {
      if (document.fullscreenElement) void document.exitFullscreen();
      return;
    }
    // A browser that refuses still shows the part over the whole page.
    part.current?.requestFullscreen?.().catch(() => undefined);
  }

  return { isFull, toggle };
}
