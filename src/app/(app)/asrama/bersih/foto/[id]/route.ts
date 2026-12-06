import { campusDay } from "@/academic-periods/campus-day";
import { may, rowLimitForAction } from "@/auth/access";
import { currentAccount } from "@/auth/current-account";
import { visibleTo } from "@/auth/visible-students";
import { database } from "@/db/database";
import { openCleaningPhoto } from "@/features/dorm/open-cleaning-photo";
import { refusalResponse, viewResponse } from "@/files/download-response";
import { fileStorage } from "@/files/file-storage";

/**
 * A photo of a proof of cleaning, shown in the page: to the residents of
 * the room whose duty it is, and to staff who may see the cleaning
 * photos, for Ketua Program Studi only of senders of their own program.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/asrama/bersih/foto/[id]">,
): Promise<Response> {
  const { id } = await context.params;
  const account = await currentAccount();
  const visible =
    account && may(account.roles, "view_dorm_cleaning_photos")
      ? visibleTo(rowLimitForAction(account, "view_dorm_cleaning_photos"))
      : null;
  const opened = await openCleaningPhoto(
    database(),
    fileStorage(),
    account,
    visible,
    id,
    campusDay(),
  );
  if (!opened.ok) return refusalResponse(opened.refusal);
  return viewResponse(opened.file);
}
