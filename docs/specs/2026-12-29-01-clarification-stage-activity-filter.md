# Filter attendance clarifications by tahapan and by activity

Depends on: Attendance clarification
Group: Kegiatan

## What we want

"Klarifikasi kehadiran" can only be searched by name or NIM and narrowed
to a status. Two more choices, "Tahapan" and "Kegiatan", let the
clarifications be checked one tahapan and one activity at a time.

## Who it is for

Everyone who may open Kegiatan karakter > Klarifikasi kehadiran: Penilai
Mahasiswa.

## What should happen

- When Penilai Mahasiswa opens the tab, then it shows "Semua tahapan" and
  "Semua kegiatan", with the status at "Diajukan" as today.
- When they choose Penanaman, Penumbuhan, Pengembangan or Pematangan,
  then only clarifications of activities of that tahapan show, and
  "Kegiatan" offers only activities of that tahapan.
- When they choose an activity, then only clarifications of that one
  schedule show. Each schedule is offered by its date and name, the
  newest first, and only when it has a clarification.
- When they change the tahapan, then "Kegiatan" goes back to "Semua
  kegiatan".
- When they also search or choose a status, then all choices apply
  together, and stay on the next page, after a reload and in a shared
  link.
- When nothing matches, then the list says "Tidak ada klarifikasi pada
  filter ini."
- When a link names a tahapan or an activity that is not offered, then
  that choice counts as not made.

## Not included

- The four numbers above the list and "Hapus semua lampiran diterima"
  still count every clarification.
- Clarifications of Asrama do not change.

## Decided

1. The filter goes by tahapan, not by semester.
2. One choice of "Kegiatan" is one schedule, as on the photo
   verification.
3. The tahapan is that of the activity, as on the PPKS schedules. A
   special or additional activity has no tahapan, so its clarifications
   show under "Semua tahapan" only.

## Steps

- [x] 1. The choice "Tahapan", with its checks.
- [x] 2. The choice "Kegiatan", which follows the tahapan, with its
  checks.
