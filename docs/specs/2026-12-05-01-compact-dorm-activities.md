# Shorter Kegiatan asrama lists, with forms and Rincian in a window

Depends on: different hours on some days for a repeating activity (PR 49)
Group: Asrama

## What we want

Jadwal harian, Kegiatan rutin and Kegiatan non rutin show less on each
row: only the name, the time and the place. Everything else moves into
Rincian, which opens in a small window over the page, as do the Tambah
and Ubah forms. One "Tambah kegiatan" button replaces the two add
buttons, and "Hapus" sits directly on each row.

## Who it is for

- Everyone who opens Kegiatan asrama sees the shorter lists and Rincian.
- Pengelola Asrama, BAM - BPHK and BAM - Kabid Sisfo also add, change and
  remove activities; other roles that may add and change keep that.

## What should happen

- When anyone opens Jadwal harian, then each row shows only Waktu,
  Kegiatan and Lokasi, with "Rincian" beside it.
- When anyone opens Kegiatan rutin, then each row shows the name, the
  repeat with its hours (for example "Setiap hari, 05.00–05.30") and the
  place, with "Rincian". Kegiatan non rutin shows the name, the date with
  its hours, and the place, with "Rincian".
- When anyone presses "Rincian", then a window opens over the page with
  everything the row used to show (Kategori, Penanggung jawab, Peserta,
  Status, Pola, Berlaku, Hari tanpa kegiatan, Jam lain, and Hadir and
  Kehadiran for those who may see them). "Tutup" or Esc closes it.
- When a role that may add presses "Tambah kegiatan", then a window opens
  with the form, which starts with a choice of "Rutin" or "Non rutin";
  the day fields change with the choice. Saving closes the window and
  shows the message on the page.
- When they press "Ubah" on a row, then the same form opens in the window
  with that activity's values. The choice of Rutin or Non rutin cannot be
  changed there.
- When Pengelola Asrama, BAM - BPHK or BAM - Kabid Sisfo presses "Hapus"
  on a row and confirms, then the activity leaves the lists, and
  "Urungkan" in the message brings it back, as "Hapus kegiatan" does now.
  Other roles see no "Hapus".
- When an activity may no longer be changed, such as a one-off of a past
  day, then its row has no "Ubah" or "Hapus", as now.
- When the page is opened on a phone, then the window fills the screen
  and each row stays a short card.

## Not included

- Any change to who may add, change or remove, or to how removing,
  "Urungkan", "Tiada kegiatan" and "Hapus beserta riwayat" work.
- Komandan lantai and the attendance count under Jadwal harian.
- Replacing a routine activity on one date (a later spec, after BAM -
  Kordum).

## Open questions

1. Status (Akan datang, Berlangsung, Selesai) on Jadwal harian: move it
   into Rincian too? Suggestion: yes, as agreed (only name, time, place).
2. "Tiada kegiatan" (no activity on one date): keep it on the row or put
   it in Rincian? Suggestion: in Rincian, so the row's "Hapus" is not
   mixed up with it.
3. "Hapus beserta riwayat" (BAM - Kabid Sisfo): suggestion: stays in
   Rincian, as now.
4. This changes the same form as PR 49. Suggestion: build after PR 49 is
   merged.

## Steps

- [ ] 1. Rincian opens in a window in all three lists, holding what the
  row shows now.
- [ ] 2. The rows of the three lists show only the name, the time and
  the place.
- [ ] 3. The Tambah and Ubah forms open in a window, under one "Tambah
  kegiatan" button with the choice of Rutin or Non rutin.
- [ ] 4. "Hapus" on each row for the roles that may remove, with its
  question and "Urungkan".
