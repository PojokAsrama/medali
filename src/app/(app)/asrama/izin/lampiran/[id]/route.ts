import { may, rowLimitForAction } from "@/auth/access";
import { currentAccount } from "@/auth/current-account";
import { visibleTo } from "@/auth/visible-students";
import { database } from "@/db/database";
import { openLeaveAttachment } from "@/features/dorm/open-leave-attachment";
import {
  downloadResponse,
  refusalResponse,
  viewResponse,
} from "@/files/download-response";
import { fileStorage } from "@/files/file-storage";

/**
 * The picture of "Lampiran data dukung" of a dorm leave request, to the
 * resident who sent it, and to staff who may see that leave, for Ketua
 * Program Studi only of their own program. It is downloaded, or with
 * `?lihat=1` shown inside the page that asks for it.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/asrama/izin/lampiran/[id]">,
): Promise<Response> {
  const { id } = await context.params;
  const account = await currentAccount();
  const visible =
    account && may(account.roles, "view_dorm_leave")
      ? visibleTo(rowLimitForAction(account, "view_dorm_leave"))
      : null;
  const opened = await openLeaveAttachment(
    database(),
    fileStorage(),
    account,
    visible,
    id,
  );
  if (!opened.ok) return refusalResponse(opened.refusal);
  const isShown = new URL(request.url).searchParams.get("lihat") === "1";
  return isShown ? viewResponse(opened.file) : downloadResponse(opened.file);
}
