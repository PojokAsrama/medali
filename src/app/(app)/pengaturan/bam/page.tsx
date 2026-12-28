import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { BamRolesScreen } from "@/features/accounts/bam-roles-screen";
import { readListParams } from "@/features/accounts/list-address";

export default async function BamRolesPage(
  props: PageProps<"/pengaturan/bam">,
) {
  const opened = await openPage("pengaturan", "bam");
  if (!may(opened.account.roles, "manage_bam_roles")) forbidden();
  const params = readListParams(await props.searchParams);
  return (
    <BamRolesScreen
      params={params}
      tabs={{ pagePath: "pengaturan", tabs: opened.tabs, open: "bam" }}
    />
  );
}
