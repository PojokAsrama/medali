import shared from "@/ui/data-screen.module.css";
import { shownMoment } from "@/ui/day";
import type { CareRoomNow } from "./care-occupants";
import { careRoomWords } from "./care-room-ids";
import styles from "./dorm-health.module.css";

export const NO_ROOM_YET = "Ruang belum dipilih";
export const NOTHING_TO_OCCUPY =
  "Belum ada ruang perawatan dan tidak ada penghuni di Isolasi Asrama.";

function Occupants({ now }: { now: CareRoomNow }) {
  if (now.occupants.length === 0 && !now.hasOthers) {
    return <span className={shared.emptyCell}>Kosong</span>;
  }
  return (
    <ul className={shared.lines}>
      {now.occupants.map((each) => (
        <li key={each.studentId}>
          <b className={shared.typed}>{each.name}</b>
          <small className={shared.detail}>
            {each.nim} · sejak {shownMoment(each.since)}
          </small>
        </li>
      ))}
      {now.hasOthers && (
        <li>{now.occupants.length > 0 ? "Terisi penghuni lain" : "Terisi"}</li>
      )}
    </ul>
  );
}

/** "Sedang ditempati": each care room with who is in it now and since when. */
export function CareRoomsNow({ rooms }: { rooms: readonly CareRoomNow[] }) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Sedang ditempati</h2>
      <p className={styles.sub}>
        Penghuni yang sekarang berstatus Isolasi Asrama, per ruang isolasi dan
        ruang difabel.
      </p>
      {rooms.length === 0 ? (
        <p className={shared.empty}>{NOTHING_TO_OCCUPY}</p>
      ) : (
        <div className={shared.tableWrap}>
          <table className={`${shared.table} ${shared.stacked}`}>
            <thead>
              <tr>
                <th>Ruang</th>
                <th>Penghuni</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((now) => (
                <tr key={now.room?.id ?? ""}>
                  <td className={shared.rowHeading} data-title="Ruang">
                    <b className={shared.typed}>
                      {now.room === null
                        ? NO_ROOM_YET
                        : careRoomWords(now.room)}
                    </b>
                  </td>
                  <td data-title="Penghuni">
                    <Occupants now={now} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
