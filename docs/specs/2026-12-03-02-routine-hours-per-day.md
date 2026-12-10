# Different hours on some days for a repeating activity

Group: Asrama

## What we want

A repeating activity can have other hours on some days of the week. For
example, "Kebersihan kamar" is at 05.00, but on Sabtu and Minggu it is at
07.30. The activity is made once, not as two activities.

## Who it is for

- Those who may add and change dorm activities now (Pengelola Asrama,
  BAM - BPHK).
- Everyone who sees, fills or is counted in dorm attendance.

## What should happen

- When the form of a repeating activity with Pola "Setiap hari" or
  "Mingguan" opens, then under Mulai and Selesai there is "Jam lain pada
  hari tertentu", with "Tambah jam lain".
- When "Tambah jam lain" is pressed, then a row appears with a tick for
  each day, Mulai and Selesai, and "Hapus" to remove the row.
- When the activity is saved with Sabtu and Minggu at 07.30–08.30, then
  Jadwal harian on a Sabtu or Minggu shows 07.30–08.30, and other days
  show the normal hours.
- When a day takes its other hours, then they are used everywhere the
  activity's time matters: the resident's Hari ini and Akan datang,
  Presensi lantai and when it opens, Penghitungan kehadiran, Dashboard
  asrama and Riwayat.
- When Kegiatan rutin lists the activity, then Waktu reads, for example,
  "05.00–06.00 · Sab, Min 07.30–08.30".
- When a row ticks a day the activity does not take place on, ticks a day
  already in another row, has no day ticked, or ends before it starts,
  then saving is refused with a clear message.
- When Pola is "Bulanan", then "Jam lain pada hari tertentu" is not
  offered.
- When the other hours are changed with "Ubah", then dates from today on
  show the change, and past dates stay as they were.
- When this change arrives, then every existing activity keeps its one
  time, so nothing already counted changes.
- When the form is used on a phone, then the rows fit the screen with no
  sideways scroll.
- When a hand-made save is sent with a bad row, then the server refuses
  it. Confirmed by a check.

## Not included

- A different place (Tempat) per day.
- Other hours for one-off activities or monthly ones.
- Replacing an activity on one date (a later spec, for BAM - Kordum).
- A smaller Kegiatan asrama page (a later spec).

## Open questions

None.

## Steps

- [x] 1. A repeating activity keeps other hours for chosen days, with its
  checks. Existing activities have none.
- [x] 2. The form shows "Jam lain pada hari tertentu", and saving checks
  the rows.
- [x] 3. Every place that shows or uses an activity's time takes the
  day's hours, with its checks.
- [x] 4. Kegiatan rutin shows the other hours. Sample data gets a daily
  "Kebersihan kamar" at 05.00, and at 07.30 on Sabtu and Minggu.

## Decided while building, because the spec did not say:

- A row offers a tick for all seven days, also on a Mingguan activity. A
  tick on a day the activity does not take place on is refused when
  saving, with a message naming the day.
- At most 7 rows, as no day may be in two rows.
- In Kegiatan rutin, Waktu writes hours as the app already does, such as
  "05:00–06:00 · Sab, Min 07:30–08:30", and lists the days of a row from
  Senin to Minggu.
- "Ubah" opens with the activity's own Mulai and Selesai on every day;
  only the screens that show one day use that day's hours.
