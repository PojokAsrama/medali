import { type SentFile, shapeFault } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import { RETURN_PHOTO_FAULTS, RETURN_PHOTO_RULE } from "./return-photo";

/**
 * The photo from the camera in a sent form, named by the server, as the
 * name the browser gives is not asked. Refused by its size before it is
 * read.
 */
export async function sentCameraPhoto(
  form: FormData,
  name: string,
): Promise<Parsed<SentFile>> {
  const photo = form.get("photo");
  if (!(photo instanceof File)) {
    return { ok: false, error: RETURN_PHOTO_FAULTS["wrong-kind"] };
  }
  const wrongShape = shapeFault(name, photo.size, RETURN_PHOTO_RULE);
  if (wrongShape) return { ok: false, error: RETURN_PHOTO_FAULTS[wrongShape] };
  return {
    ok: true,
    value: { name, bytes: new Uint8Array(await photo.arrayBuffer()) },
  };
}
