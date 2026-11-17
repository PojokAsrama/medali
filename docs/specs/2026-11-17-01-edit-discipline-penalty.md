# Edit discipline penalty

Depends on: Recording a discipline penalty, Discipline penalty follow-up
Group: Pembinaan

## What we want

On Pembinaan › Pelanggaran disiplin, each row of "Daftar pelanggaran"
gets an "Ubah" button. It opens a form to correct a penalty that was
recorded wrongly: Tanggal pelanggaran, Uraian pelanggaran, Nomor
keputusan and the kerja sosial part. Today a saved penalty cannot be
corrected.

## Who it is for

- Change: Pembina Disiplin Mahasiswa and Kepala Unit.
- Read only, with no button: Direktur / Wakil Direktur, Ketua Program
  Studi (their program only) and Pengasuh (their own mentees only).

## What should happen

- When Pembina Disiplin Mahasiswa opens the tab, then every row shows
  "Ubah" next to "Rincian", except a "Ditetapkan" row, which has none.
- When they press "Ubah", then a form opens with the student's name,
  Kategori and Jenjang shown but fixed, and Tanggal pelanggaran, Uraian
  pelanggaran and Nomor keputusan already filled in. When the Jenjang
  carries kerja sosial, it also has Bentuk kerja sosial, Lokasi kerja
  sosial and Mulai kerja sosial, with "Selesai pada ...".
- When they change Mulai kerja sosial, then "Selesai pada ..." moves
  with it, for the same length as before.
- When they change something and press "Simpan", then the form closes,
  the row and "Rincian" show the new values, a message says
  "Pelanggaran diperbarui", and "Kerja sosial belum selesai" updates.
- When Uraian is under 5 letters, no Bentuk kerja sosial is chosen,
  "lainnya" has no text, Tanggal pelanggaran is in the future or falls
  in no academic period, or Mulai kerja sosial is before Tanggal
  pelanggaran, then nothing is saved and the form says why, the same
  rules as "Simpan pelanggaran".
- When Tanggal pelanggaran moves to another semester on a Berat jenjang
  pertama penalty, then the semester to repeat follows the new date.
- When a reading role opens the tab, then there is no "Ubah". When a
  reading role sends a hand-made change, or anyone sends a change to a
  "Ditetapkan" penalty or tries to change the student, Kategori or
  Jenjang, then the server refuses it. Confirmed by a check.
- When two people change the same penalty at once, then the second is
  refused with a message and sees the current values. Confirmed by a
  check.
- When a change is saved, then a line goes to the log that cannot be
  changed: who, when, before and after. Confirmed by a check.
- When the form is opened on a phone, then it fits one column with no
  sideways scroll.

## Not included

- Changing the student, Kategori or Jenjang; a penalty with one of
  these wrong needs its own spec.
- Removing a penalty.
- Showing the change history on screen; it is kept in the log only.

## Open questions

None.

## Steps

- [x] 1. The server accepts a change to a penalty, with its rules, its
  permission checks and the log line.
- [x] 2. The "Ubah" button and form on "Daftar pelanggaran".
