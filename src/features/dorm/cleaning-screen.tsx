import type { SQL } from "drizzle-orm";
import type { ReactNode } from "react";
import { database } from "@/db/database";
import shared from "@/ui/data-screen.module.css";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead, TabNote } from "@/ui/tabbed-head";
import { dayWords } from "./activity-words";
import styles from "./cleaning.module.css";
import { type CleaningParams, shownDorms } from "./cleaning-address";
import type { DutyRights } from "./cleaning-assessment";
import { CleaningBreaksPanel } from "./cleaning-breaks-panel";
import { CleaningDaySwitch } from "./cleaning-day-switch";
import { CleaningPlacesBoard, type DormPlaces } from "./cleaning-places-board";
import { ProofHoursPanel } from "./cleaning-proof-hours-panel";
import { readDormProofHours } from "./cleaning-proof-hours-store";
import { CleaningRanking } from "./cleaning-ranking";
import { CleaningRollingPanel } from "./cleaning-rolling-panel";
import { isChangeable, placeRows } from "./cleaning-rows";
import { CleaningScheduleBoard } from "./cleaning-schedule-board";
import { CleaningSwitch } from "./cleaning-switch";
import { type CleaningView, loadCleaning } from "./cleaning-view";
import type { RoomKey } from "./own-record";

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

function CleaningNumber({
  label,
  amount,
  note,
}: {
  label: string;
  amount: number;
  note: string;
}) {
  return (
    <div className={styles.number}>
      <dt className={styles.numberLabel}>{label}</dt>
      <dd className={styles.numberValue}>{shown(amount)}</dd>
      <dd className={styles.numberNote}>{note}</dd>
    </div>
  );
}

function CleaningNumbers({ view, day }: { view: CleaningView; day: string }) {
  const rooms = view.schedules.reduce(
    (sum, schedule) => sum + schedule.rooms.length,
    0,
  );
  return (
    <dl className={styles.numbers}>
      <CleaningNumber
        label="Tempat pembersihan"
        amount={view.places.length}
        note={`ditambah ${shown(rooms)} kamar`}
      />
      <CleaningNumber
        label="Tugas hari dipilih"
        amount={view.dutiesOnDay}
        note={dayWords(day)}
      />
      <CleaningNumber
        label="Menunggu validasi"
        amount={view.waiting.waiting}
        note="penilaian BAM"
      />
      <CleaningNumber
        label="Pembersihan ulang"
        amount={view.waiting.repeats}
        note="belum dinilai"
      />
    </dl>
  );
}

/**
 * Pembersihan asrama for staff: the numbers, the places of the dorms shown,
 * the schedule of one date with its judgements, and the ranking of rooms.
 * It shows rooms by number, and of students only the names over the
 * photos the room sent and who was ticked, to those who may see them. `today` is the day on
 * campus. `ownPart` is the resident part of an account that also lives
 * in the dorm, shown above the rest.
 */
export async function CleaningScreen({
  tabs,
  params,
  today,
  rights,
  ownPart,
  ownRoom,
  photosVisible,
  maySetProofHours,
}: {
  tabs: TabLinksProps;
  params: CleaningParams;
  today: string;
  /** What the account may do with places and duties; nothing when it only sees them. */
  rights: DutyRights;
  /** The account's own resident part; null when it has none. */
  ownPart: ReactNode;
  /** The room the account's own student lives in, or null. */
  ownRoom: RoomKey | null;
  /** The senders whose cleaning photos the account may see; null for none. */
  photosVisible: SQL | null;
  /** Whether the account sets "Jam kirim bukti" of the dorms. */
  maySetProofHours: boolean;
}) {
  const mayManage = rights.manage;
  const [view, proofHours] = await Promise.all([
    loadCleaning(database(), params, today, photosVisible),
    maySetProofHours
      ? readDormProofHours(database(), shownDorms(params), today)
      : null,
  ]);
  const groups: DormPlaces[] = view.schedules.map((schedule) => ({
    dorm: schedule.dorm,
    places: view.places.filter((place) => place.dorm === schedule.dorm),
    rooms: view.studentRooms.get(schedule.dorm) ?? [],
    plan: view.plans.get(schedule.dorm) ?? [],
    running: view.running,
  }));
  const mayChange = mayManage && isChangeable(params.day, today);
  return (
    <>
      <TabbedHead
        title="Asrama"
        tabs={tabs}
        lede="Tempat pembersihan bersama tiap asrama dan kamar yang bertugas membersihkannya."
      >
        {!mayManage && (
          <TabNote>
            Pembersihan asrama dikelola oleh Pengelola Asrama dan BAM. Anda
            dapat melihat tempat, jadwal, penilaian dan skornya.
          </TabNote>
        )}
      </TabbedHead>
      {ownPart}
      <CleaningSwitch params={params} today={today} />
      <CleaningNumbers view={view} day={params.day} />
      {proofHours !== null && <ProofHoursPanel dorms={proofHours} />}
      {mayManage && (
        <CleaningBreaksPanel
          breaks={view.breaks}
          dorms={shownDorms(params)}
          today={today}
        />
      )}
      {mayManage && <CleaningRollingPanel groups={groups} today={today} />}
      <p className={styles.note}>
        Satu tugas pembersihan dikerjakan oleh satu kelompok, yaitu seluruh
        penghuni satu kamar. BAM menilai <b>Memenuhi</b> atau{" "}
        <b>Tidak memenuhi</b>, lalu Pengelola Asrama memvalidasi. Setelah
        divalidasi, kamar mendapat <b>+1</b> untuk Memenuhi atau <b>−1</b> untuk
        Tidak memenuhi, dan hasil Tidak memenuhi otomatis dijadwalkan
        pembersihan ulang keesokan harinya.
      </p>
      <section className={shared.panel}>
        <h2 className={shared.heading}>Tempat pembersihan</h2>
        <p className={styles.sub}>
          Tempat yang dibersihkan bergiliran, per lantai: satu kamar satu
          sektor. Tiap tempat mulai dari kamar awalnya, lalu pindah ke kamar
          lain di lantai yang sama. Kamar kosong dan kamar yang hanya berisi
          kakak pendamping tidak ikut dihitung. Perubahan tempat berlaku untuk
          tugas mulai besok; tempat yang sudah berjalan tetap di kamarnya sampai
          hari pindah berikutnya.
        </p>
        <CleaningPlacesBoard
          groups={groups}
          mayManage={mayManage}
          formDorm={params.dorm ?? "dana_rakca"}
          today={today}
          turns={view.turns}
        />
      </section>
      <section className={shared.panel}>
        <div className={styles.head}>
          <div>
            <h2 className={`${shared.heading} ${styles.title}`}>
              Jadwal pembersihan
            </h2>
            {mayManage && (
              <p className={styles.sub}>
                Tugas dibuat otomatis setiap hari mulai pukul 00.00: tempat yang
                sedang gilirannya, atau kamar sendiri bagi kamar tanpa tempat.
                Pilih tanggal untuk mengubah tugas pada tanggal itu saja.
              </p>
            )}
          </div>
          <CleaningDaySwitch params={params} today={today} />
        </div>
        {view.schedules.map((schedule) => (
          <CleaningScheduleBoard
            key={schedule.dorm}
            scope={{
              dorm: schedule.dorm,
              params,
              today,
              rooms: schedule.rooms,
              mayChange: mayChange && schedule.dayOff === null,
              dayOff: schedule.dayOff,
              rights,
              ownRoom,
              proofs: view.proofs,
              proofHours: schedule.proofHours,
              turns: view.turnsOnDay,
            }}
            rows={placeRows(schedule.places, view.placeDuties)}
            ownRooms={schedule.ownRooms}
            scheduledRooms={schedule.scheduledRooms}
          />
        ))}
      </section>
      <CleaningRanking ranking={view.ranking} params={params} today={today} />
    </>
  );
}
