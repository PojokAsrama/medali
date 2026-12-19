import { campusDay } from "@/academic-periods/campus-day";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { openPosterPicture } from "@/features/announcements/open-poster-picture";
import { refusalResponse, viewResponse } from "@/files/download-response";
import { fileStorage } from "@/files/file-storage";

/**
 * The picture of a poster, shown in the page: a running one to a student,
 * and any to those who manage posters.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/pengumuman/gambar/[id]">,
): Promise<Response> {
  const account = await currentAccount();
  const { id } = await context.params;
  const opened = await openPosterPicture(
    database(),
    fileStorage(),
    account,
    id,
    campusDay(),
  );
  if (!opened.ok) return refusalResponse(opened.refusal);
  return viewResponse(opened.file);
}
