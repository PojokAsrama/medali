import shared from "@/ui/data-screen.module.css";
import { NumberCards, WaitingCard } from "@/ui/number-cards";
import { WaitingBlock } from "@/ui/waiting-part";
import board from "./dashboard.module.css";
import type { HealthShown } from "./dashboard-health";

/** What each of the four numbers of Dashboard asrama counts. */
export const NUMBER_LABELS = {
  residents: "Penghuni asrama",
  out: "Sedang di luar asrama",
  waiting: "Izin menunggu verifikasi",
  attendance: "Kehadiran 7 hari terakhir",
} as const;

/** The four numbers while they load. */
export function NumbersWaiting() {
  return (
    <NumberCards loading>
      {Object.values(NUMBER_LABELS).map((label) => (
        <WaitingCard key={label} label={label} />
      ))}
    </NumberCards>
  );
}

/** A panel while its numbers load: its heading, and the place they take. */
export function PanelWaiting({
  heading,
  sub,
  tall = false,
}: {
  heading: string;
  /** The line beside the heading that needs no numbers, if there is one. */
  sub?: string;
  tall?: boolean;
}) {
  return (
    <section className={shared.panel} aria-busy="true">
      <div className={board.head}>
        <h2 className={shared.heading}>{heading}</h2>
        {sub !== undefined && <span className={board.sub}>{sub}</span>}
      </div>
      <WaitingBlock tall={tall} />
    </section>
  );
}

/** The health panels the account sees, while they load. */
export function HealthWaiting({ shown }: { shown: HealthShown }) {
  return (
    <div className={board.parts}>
      {shown.physical && <PanelWaiting heading="Kesehatan jasmani penghuni" />}
      {shown.mental && (
        <PanelWaiting heading="Kesehatan mental penghuni" sub="rekap anonim" />
      )}
    </div>
  );
}
