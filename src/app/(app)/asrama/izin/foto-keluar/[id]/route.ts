import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { leaveDeparturePhotoReach } from "@/features/dorm/leave-reach";
import { openDeparturePhoto } from "@/features/dorm/open-departure-photo";
import { refusalResponse, viewResponse } from "@/files/download-response";
import { fileStorage } from "@/files/file-storage";

/**
 * The photo of a report of leaving the dorm on leave, shown in the page:
 * to the resident who sent it, and to staff who may see that leave, for
 * Ketua Program Studi only of their own program, and to BAM - KI for
 * every leave they review.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/asrama/izin/foto-keluar/[id]">,
): Promise<Response> {
  const { id } = await context.params;
  const account = await currentAccount();
  const visible = account ? leaveDeparturePhotoReach(account) : null;
  const opened = await openDeparturePhoto(
    database(),
    fileStorage(),
    account,
    visible,
    id,
  );
  if (!opened.ok) return refusalResponse(opened.refusal);
  return viewResponse(opened.file);
}
