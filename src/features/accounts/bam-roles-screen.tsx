import { database } from "@/db/database";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import { BamPanel } from "./bam-panel";
import { bamRolesAddress, type ListParams } from "./list-address";
import { listBamStudents } from "./list-bam-students";

/** The BAM students only, for a role that does not manage the staff accounts. */
export async function BamRolesScreen({
  params,
  tabs,
}: {
  params: ListParams;
  tabs: TabLinksProps;
}) {
  const list = await listBamStudents(database(), params.bamPage);
  return (
    <>
      <TabbedHead
        title="Pengaturan"
        tabs={tabs}
        lede="Beri, ubah, atau hapus peran Badan Asrama Mahasiswa pada mahasiswa aktif."
      />
      <BamPanel
        list={list}
        editing={params.bamEditing}
        addressOf={bamRolesAddress}
      />
    </>
  );
}
