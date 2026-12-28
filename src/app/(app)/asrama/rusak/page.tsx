import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { currentDorm } from "@/features/dorm/current-dorm";
import { DamageCards } from "@/features/dorm/damage-cards";
import { DamageForm } from "@/features/dorm/damage-form";
import { readDamageList } from "@/features/dorm/damage-list";
import { readDamageRooms } from "@/features/dorm/damage-rooms";
import { readAssetStaff } from "@/features/dorm/damage-staff";
import { residentHeader } from "@/features/dorm/resident-header";
import shared from "@/ui/data-screen.module.css";
import { TabbedHead } from "@/ui/tabbed-head";

/**
 * The tab Kerusakan aset: a resident's report form of their own dorm,
 * then the reports the account may see.
 */
export default async function DormDamagePage(
  props: PageProps<"/asrama/rusak">,
) {
  const { account, tabs } = await openPage("asrama", "rusak");
  const dorm = await currentDorm(account.studentId);
  const reports = dorm !== null && may(account.roles, "report_dorm_damage");
  const asked = Number((await props.searchParams).hal);
  const page = Number.isInteger(asked) && asked > 0 ? asked : 1;
  return (
    <>
      <TabbedHead
        title="Asrama"
        tabs={{ pagePath: "asrama", tabs, open: "rusak" }}
        lede={await residentHeader(account.studentId)}
      />
      {reports && (
        <section className={shared.panel}>
          <h2 className={shared.heading}>Lapor kerusakan</h2>
          <DamageForm
            rooms={await readDamageRooms(database(), dorm)}
            staff={await readAssetStaff(database(), dorm, campusDay())}
          />
        </section>
      )}
      <DamageCards
        list={await readDamageList(database(), account, campusDay(), page)}
      />
    </>
  );
}
