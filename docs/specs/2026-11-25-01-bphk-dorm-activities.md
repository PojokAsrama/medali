# BAM - BPHK adds and changes dorm activities

Depends on: Dorm activities
Group: Asrama

## What we want

BAM - BPHK may add and change dorm activities on Kegiatan asrama, both
repeating (rutin) and one-off (non rutin), the same way Pengelola Asrama
does now. Pengelola Asrama keeps every right it has today.

## Who it is for

- BAM - BPHK. Pengelola Asrama keeps what it has.

## What should happen

- When BAM - BPHK opens Kegiatan asrama, then they see "Tambah kegiatan
  rutin", "Tambah kegiatan non rutin", and "Ubah" on each activity, as
  Pengelola Asrama does.
- When BAM - BPHK fills the form and presses "Simpan kegiatan", then the
  activity appears on every date it takes place, with the same message
  and the same refusals as for Pengelola Asrama.
- When BAM - BPHK presses "Ubah" and then "Simpan perubahan", then the
  dates from today on show the change and past dates stay as they were.
- When BAM - BPHK opens Kegiatan asrama, then "Tiada kegiatan" and "Hapus
  kegiatan" are not offered. When they send either by hand, the server
  refuses it. Confirmed by a check.
- When another BAM role, such as BAM - KI, sends a hand-made add or
  change, then the server refuses it. Confirmed by a check.
- When Pengelola Asrama uses the page, then nothing changes for them.

## Not included

- "Tiada kegiatan" and "Hapus kegiatan" for BAM - BPHK.
- Any change for the other BAM roles.

## Decided

1. "Tiada kegiatan" and "Hapus kegiatan" stay with Pengelola Asrama only.
2. BAM - BPHK may fill "Hari tanpa kegiatan rutin ini" in the form, as it
   is part of adding and changing.
3. BAM - BPHK may change every activity, also those made by Pengelola
   Asrama.

## Steps

- [x] 1. A new right, to add and change dorm activities, is given to
  Pengelola Asrama and BAM - BPHK, with its checks.
- [x] 2. Kegiatan asrama shows the add buttons and "Ubah" to BAM - BPHK,
  and saving uses the new right. "Tiada kegiatan" and "Hapus kegiatan"
  stay behind the old right.
