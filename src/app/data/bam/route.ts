import { database } from "@/db/database";
import { bamAnswerer } from "@/features/dorm/answer-bam";
import { readBamReadKey } from "@/settings";

const answer = bamAnswerer({
  database,
  key: readBamReadKey(),
  now: () => new Date(),
  log: console.log,
});

/**
 * Where the BAM web reads approved leave and the dorm health status, with
 * its key. It only reads: there is nothing here to send data to.
 */
export async function GET(request: Request): Promise<Response> {
  return answer(request);
}
