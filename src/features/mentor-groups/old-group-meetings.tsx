import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import type { OldGroupMeeting } from "./old-group-page";

/** What the row of a meeting without a list says. */
function withoutListWords(meeting: OldGroupMeeting): string {
  return meeting.isPassedOn
    ? "Dilanjutkan oleh pengasuh baru"
    : "Daftar hadir belum diisi pengasuh lama";
}

function MeetingRow({ meeting }: { meeting: OldGroupMeeting }) {
  const { number, saved } = meeting;
  if (saved === null) {
    return (
      <tr>
        <td data-title="Pertemuan">{number}</td>
        <td data-title="Daftar hadir" colSpan={5}>
          {withoutListWords(meeting)}
        </td>
      </tr>
    );
  }
  return (
    <tr>
      <td data-title="Pertemuan">{number}</td>
      <td data-title="Tanggal dan topik">
        {shownDay(saved.heldOn)}
        <small className={shared.detail}>{saved.topic}</small>
      </td>
      <td data-title="Hadir">{saved.present}</td>
      <td data-title="Izin">{saved.excused}</td>
      <td data-title="Sakit">{saved.sick}</td>
      <td data-title="Alpa">{saved.absent}</td>
    </tr>
  );
}

/** The meetings of a "Kelompok lama" in the period it was formed anew in. */
export function OldGroupMeetings({
  meetings,
}: {
  meetings: OldGroupMeeting[];
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Pertemuan</th>
            <th>Tanggal dan topik</th>
            <th>Hadir</th>
            <th>Izin</th>
            <th>Sakit</th>
            <th>Alpa</th>
          </tr>
        </thead>
        <tbody>
          {meetings.map((meeting) => (
            <MeetingRow key={meeting.number} meeting={meeting} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
