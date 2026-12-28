# Attendance clarification until the end of the semester

Depends on: Attendance clarification
Group: Kegiatan

## What we want

A student can ask for a clarification of a character activity until the
semester of that activity ends, instead of until 7 days after the upload
time ends. Penilai Mahasiswa and the student see the new limit on
screen.

## Who it is for

- Ask: Mahasiswa.
- Decide: Penilai Mahasiswa.

## What should happen

- When a student opens "Riwayat kehadiran" more than 7 days after the
  upload time of an activity they missed, and its semester has not
  ended, then they see "Ajukan klarifikasi" and can send it.
- When the semester of that activity has ended, or was closed with
  "Tutup semester", then the row shows "Batas klarifikasi lewat", and a
  form sent by hand is refused with "Batas klarifikasi sudah lewat."
  Confirmed by a check.
- When a student reads the note under the table, then it says a
  clarification can be sent until the semester ends, and that Penilai
  Mahasiswa checks it.
- When Penilai Mahasiswa opens "Klarifikasi kehadiran", then the fourth
  number "Batas pengajuan" shows the last day of the running semester,
  with "akhir semester berjalan" under it, and no longer "7 hari".
- When a clarification is asked again after a rejection, then the same
  limit applies.

## Not included

- Clarifications of Asrama activities keep their own limit.
- Character grades and "Tutup semester" themselves do not change.

## Decided

1. An activity belongs to the semester that holds its last upload day.
   When that day falls between two semesters, it belongs to the next
   one.
2. A semester closed with "Tutup semester" before its last day closes
   its clarifications at that moment, so fixed grades do not change.
3. "Batas pengajuan" shows the last day of the running semester as a
   date, such as "31 Jan 2027", with "akhir semester berjalan" under it.

## Steps

- [x] 1. The new rule for the clarification time, with its checks, used
  on the screen and on the server.
- [x] 2. The new words in the note under "Riwayat kehadiran" and in the
  number "Batas pengajuan".
