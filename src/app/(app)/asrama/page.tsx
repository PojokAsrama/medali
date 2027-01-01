import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { currentDorm } from "@/features/dorm/current-dorm";
import { DormHome } from "@/features/dorm/dorm-home";
import { readInChargeToday } from "@/features/dorm/kaping-today";
import { residentHeader } from "@/features/dorm/resident-header";

/** Asrama itself: the BAM profile web and its parts for a student, the first tab for any other account. */
export default async function DormPage() {
  const { account, tabs } = await openPage("asrama");
  const [room, inCharge] = await Promise.all([
    residentHeader(account.studentId),
    currentDorm(account.studentId).then((dorm) =>
      readInChargeToday(database(), dorm),
    ),
  ]);
  return <DormHome tabs={tabs} room={room} inCharge={inCharge} />;
}
