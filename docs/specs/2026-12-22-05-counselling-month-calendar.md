# Kalender bulanan jadwal konseling

Depends on: Konseling tabs (merged)
Group: Konseling

## What we want

The tab Kalender of Konseling shows the counselling of a month as a
calendar. Each day lists the hour and the student of every request on
it, in one colour while it waits and in another once a time is agreed.
A mark leads to that request in "Jadwal konseling".

## Who it is for

- Konselor only. Kepala Unit Pembangunan Karakter keeps "Jadwal
  konseling" as today, without the calendar.

## What should happen

- When the tab Kalender opens, then "Kalender konseling" stands above
  "Jadwal konseling" and shows the running month, as "Desember 2026".
- The month is a grid of weeks from Senin to Minggu. Days of the months
  before and after are blank, and today is marked.
- Each day lists one mark per request of every Jenis held or asked on
  it, by hour: the hour and the student's name, as "08:30 Adit Nugraha".
- A request in "Diajukan", "Usulan jadwal lain" or "Minta jadwal ulang"
  is in the colour of "Pengajuan". One in "Dijadwalkan" is in the colour of "Dijadwalkan".
  A legend under the month names both colours.
- The colour is never the only sign: each mark also carries its status
  for a screen reader and when the pointer rests on it.
- Requests that are Selesai, Tidak hadir or Dibatalkan, and assignments
  still Menunggu jadwal, are not on the calendar.
- "Bulan sebelumnya" and "Bulan berikutnya" move the month. "Bulan ini"
  comes back to the running month. The month is kept in the address, and
  opening the tab without it shows the running month again.
- When a mark is pressed, then "Jadwal konseling" shows only that
  request, scrolled into view, with "Tampilkan semua jadwal" to return
  to the whole list, the month kept.
- A day with many requests grows taller; no mark is hidden.
- When opened on a phone, then the month becomes a list of the days that
  have requests, each with its marks, with the same colours and
  buttons.
- Kepala Unit, and every other role without Konselor, sees no calendar,
  and the month in the address changes nothing for them. An account
  holding Konselor beside another role sees it. Confirmed by a check.

## Not included

- Changing a request from the calendar: that stays in "Jadwal
  konseling".
- A week or day view, public holidays, and Konselor duty days.
- Filters by Konselor, Jenis or status on the calendar.

## Open questions

None.

## Steps

- [x] 1. The requests of a month, by day and hour, with their status,
  for Konselor only, through a right of its own.
- [x] 2. "Kalender konseling" with the month, the colours, the legend
  and the month buttons, kept in the address.
- [x] 3. A mark leads to that request alone in "Jadwal konseling".
- [ ] 4. The month as a list of days on a phone.
