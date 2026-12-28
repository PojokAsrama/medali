import { openPage } from "@/auth/open-page";
import { DormHome } from "@/features/dorm/dorm-home";
import { residentHeader } from "@/features/dorm/resident-header";

/** Asrama itself: the BAM profile web and its parts for a student, the first tab for any other account. */
export default async function DormPage() {
  const { account, tabs } = await openPage("asrama");
  return (
    <DormHome tabs={tabs} room={await residentHeader(account.studentId)} />
  );
}
