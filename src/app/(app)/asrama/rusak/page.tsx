import { openPage } from "@/auth/open-page";
import { residentHeader } from "@/features/dorm/resident-header";
import { TabbedHead } from "@/ui/tabbed-head";

/** The tab Kerusakan aset. */
export default async function DormDamagePage() {
  const { account, tabs } = await openPage("asrama", "rusak");
  return (
    <TabbedHead
      title="Asrama"
      tabs={{ pagePath: "asrama", tabs, open: "rusak" }}
      lede={await residentHeader(account.studentId)}
    />
  );
}
