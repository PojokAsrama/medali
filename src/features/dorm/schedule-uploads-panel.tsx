import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import type { ScheduleUploads } from "./schedule-uploads";
import { shownHour } from "./violation-words";

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

/**
 * "Riwayat unggahan jadwal": each schedule file saved, who saved it and
 * when, and how many activities it added and changed.
 */
export function ScheduleUploadsPanel({
  uploads,
  addressOf,
}: {
  uploads: ScheduleUploads;
  /** The address of a page of the list. */
  addressOf: (page: number) => string;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Riwayat unggahan jadwal</h2>
      {uploads.rows.length === 0 ? (
        <p className={shared.empty}>Belum ada berkas jadwal yang diunggah.</p>
      ) : (
        <>
          <div className={shared.tableWrap}>
            <table className={`${shared.table} ${shared.stacked}`}>
              <thead>
                <tr>
                  <th>Diunggah</th>
                  <th>Berkas</th>
                  <th>Baru</th>
                  <th>Diubah</th>
                </tr>
              </thead>
              <tbody>
                {uploads.rows.map((upload) => (
                  <tr key={upload.id}>
                    <td className={shared.rowHeading} data-title="Diunggah">
                      <b>{shownHour(upload.enteredAt)}</b>
                      <small className={`${shared.detail} ${shared.typed}`}>
                        {upload.enteredBy}
                      </small>
                    </td>
                    <td data-title="Berkas">
                      <span className={shared.typed}>{upload.fileName}</span>
                    </td>
                    <td data-title="Baru">{shown(upload.added)}</td>
                    <td data-title="Diubah">{shown(upload.changed)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ListPager
            page={uploads.page}
            matching={uploads.matching}
            noun="unggahan"
            keepsPlace
            stepsOnOnePage={false}
            addressOf={addressOf}
          />
        </>
      )}
    </section>
  );
}
