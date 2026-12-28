import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { openDamagePhoto } from "@/features/dorm/open-damage-photo";
import { refusalResponse, viewResponse } from "@/files/download-response";
import { fileStorage } from "@/files/file-storage";

/** The photo of a damage or of its repair, shown in the page. */
export async function GET(
  _request: Request,
  context: RouteContext<"/asrama/rusak/foto/[id]">,
): Promise<Response> {
  const { id } = await context.params;
  const account = await currentAccount();
  const opened = await openDamagePhoto(database(), fileStorage(), account, id);
  if (!opened.ok) return refusalResponse(opened.refusal);
  return viewResponse(opened.file);
}
