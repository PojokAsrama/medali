import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { leavePhotoReach } from "@/features/dorm/leave-reach";
import { openReturnPhoto } from "@/features/dorm/open-return-photo";
import { refusalResponse, viewResponse } from "@/files/download-response";
import { fileStorage } from "@/files/file-storage";

/**
 * The photo of a report of a return from dorm leave, shown in the page:
 * to the resident who sent it, and to staff who may see that leave, for
 * Ketua Program Studi only of their own program, and to BAM - KI once
 * the leave has a report of a return.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/asrama/izin/foto/[id]">,
): Promise<Response> {
  const { id } = await context.params;
  const account = await currentAccount();
  const visible = account ? leavePhotoReach(account) : null;
  const opened = await openReturnPhoto(
    database(),
    fileStorage(),
    account,
    visible,
    id,
  );
  if (!opened.ok) return refusalResponse(opened.refusal);
  return viewResponse(opened.file);
}
