# BAM - BPHK and Kabid Sisfo remove dorm activities

Depends on: BAM - BPHK adds and changes dorm activities
Group: Asrama

## What we want

BAM - BPHK and BAM - Kabid Sisfo may use "Tiada kegiatan" and "Hapus
kegiatan" on Kegiatan asrama, the same way Pengelola Asrama does now.
Pengelola Asrama keeps every right it has.

## Who it is for

- BAM - BPHK and BAM - Kabid Sisfo. Pengelola Asrama keeps what it has.

## What should happen

- When BAM - BPHK or Kabid Sisfo opens Jadwal harian, then they see
  "Tiada kegiatan" on each repeating activity and "Hapus kegiatan" on
  each activity, as Pengelola Asrama does.
- When they press "Tiada kegiatan" on a date and confirm, then that date
  no longer shows the activity, and it is listed under "Hari tanpa
  kegiatan".
- When they press "Hapus kegiatan" and confirm, then the activity leaves
  the schedule, and "Urungkan" in the message brings it back. Only the
  person who removed it can bring it back this way.
- When another BAM role, such as BAM - KI, sends either by hand, then
  the server refuses it. Confirmed by a check.
- When Pengelola Asrama uses the page, then nothing changes for them.

## Not included

- Any change for the other BAM roles.
- Any change to how removing works: past dates, undo, or the "Kegiatan
  sudah diubah orang lain" message.

## Steps

- [x] 1. The right to remove activities and mark days without them is
  given to BAM - BPHK and BAM - Kabid Sisfo too, with its checks.
- [ ] 2. Jadwal harian shows "Tiada kegiatan" and "Hapus kegiatan" to
  both.
