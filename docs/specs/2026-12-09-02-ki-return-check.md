# BAM - KI checks return reports

Group: Asrama

## What we want

On Perizinan asrama, BAM - KI checks a return report that waits for BAM,
as BAM - BPHK does today. "Setujui" accepts it. "Tolak" rejects it and
puts the resident on "Pengumuman pelanggaran" with the status
"Klarifikasi ke BAM". BAM - KI sees the leave photos to judge the report.

## Who it is for

- Check reports and see photos: BAM - KI.
- See the result: the resident, and the roles that already read
  Pengumuman pelanggaran.

## What should happen

- When BAM - KI opens the filter "Laporan kembali menunggu", then each
  report with "Menunggu verifikasi BAM" shows "Setujui" and "Tolak".
- When BAM - KI opens such a card, then they can open the "Keluar" and
  "Masuk" photos, as Pengelola Asrama can.
- When BAM - KI presses "Setujui", then the report becomes "Diverifikasi
  BAM" and goes on to Pengelola Asrama, as after "Verifikasi" by BAM -
  BPHK. Nothing else happens.
- When BAM - KI presses "Tolak", then a note is required, at most 500
  characters. The report becomes Ditolak, and the resident sees the note
  and sends a new photo, as today.
- When a report is rejected that way, then the resident shows on
  Pengumuman pelanggaran at once, on the day of the report, with the
  reason "Laporan kembali ditolak: (note)", and "Klarifikasi ke BAM" as
  both its Hukuman and its status. It does not count toward SP, has no
  advocacy time, and stays so.
- When BAM - BPHK presses "Tolak", then no violation is added, as today.
- When the resident opens their own violations, then they see the same
  entry with "Klarifikasi ke BAM".
- When BAM - KI checks their own report, a report that no longer waits,
  or a report another BAM decided at the same moment, then the server
  refuses it with a message. Confirmed by a check.
- When BAM - KI opens a photo of a leave with no return report, then the
  server refuses it. Confirmed by a check.
- When the sample data is loaded, then a few reports wait for BAM, and
  one rejected by BAM - KI shows on Pengumuman pelanggaran.
- On a phone, the buttons and photos fit the screen with no sideways
  scroll.

## Not included

- How a "Klarifikasi ke BAM" entry ends later; a later spec decides.
- Violation types and points. If that work merges first, this entry is
  given a type then.
- Any change to what BAM - BPHK or Pengelola Asrama do.

## Open questions

None.

## Steps

- [x] 1. A violation can be "Klarifikasi ke BAM", with its checks, and
  the sample data has one.
- [x] 2. BAM - KI gets "Setujui" and "Tolak" on waiting return reports,
  with checks.
- [x] 3. "Tolak" by BAM - KI adds the entry to Pengumuman pelanggaran.
- [ ] 4. BAM - KI opens the "Keluar" and "Masuk" photos, with checks.
