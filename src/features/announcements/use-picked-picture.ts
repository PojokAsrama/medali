import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { shrinkPhoto } from "@/ui/shrink-photo";
import {
  NOT_A_PICTURE,
  PICTURE_MAX_SIDE,
  pickedPictureFault,
} from "./poster-picture";

export interface PickedPicture {
  blob: Blob;
  /** The address the browser shows the picture from. */
  preview: string;
}

async function madeSmaller(file: File): Promise<PickedPicture | null> {
  try {
    const blob = await shrinkPhoto(file, PICTURE_MAX_SIDE);
    if (blob === null) return null;
    return { blob, preview: URL.createObjectURL(blob) };
  } catch (error) {
    console.error("A picked picture was not made smaller.", error);
    return null;
  }
}

/**
 * The picture picked in a form, made smaller in the browser. A file that
 * is refused leaves the one picked before in place, and `onFault` is told
 * what was wrong, or null for a good one.
 */
export function usePickedPicture(onFault: (fault: string | null) => void) {
  const [picture, setPicture] = useState<PickedPicture | null>(null);
  const [reading, setReading] = useState(false);
  const held = useRef(picture);
  held.current = picture;

  // The browser keeps a preview until it is let go of.
  useEffect(
    () => () => {
      if (held.current) URL.revokeObjectURL(held.current.preview);
    },
    [],
  );

  function replace(next: PickedPicture | null) {
    if (held.current) URL.revokeObjectURL(held.current.preview);
    setPicture(next);
  }

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can then be picked again.
    event.target.value = "";
    if (file === undefined || reading) return;
    const fault = pickedPictureFault(file);
    if (fault !== null) {
      onFault(fault);
      return;
    }
    setReading(true);
    const next = await madeSmaller(file);
    setReading(false);
    onFault(next === null ? NOT_A_PICTURE : null);
    if (next !== null) replace(next);
  }

  return { picture, reading, pick, clear: () => replace(null) };
}
