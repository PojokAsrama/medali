import { currentAccount } from "@/auth/current-account";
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
 * resident who sent it. It is downloaded, or with `?lihat=1` shown
 * inside the page that asks for it.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/asrama/izin/lampiran/[id]">,
): Promise<Response> {
  const { id } = await context.params;
  const account = await currentAccount();
  const opened = await openLeaveAttachment(
    database(),
    fileStorage(),
    account,
    id,
  );
  if (!opened.ok) return refusalResponse(opened.refusal);
  const isShown = new URL(request.url).searchParams.get("lihat") === "1";
  return isShown ? viewResponse(opened.file) : downloadResponse(opened.file);
}
