# Floor attendance grouped by room

Depends on: BAM - Kabid Sisfo and rotating floor commanders
Group: Asrama

## What we want

The list in "Presensi lantai" is grouped by room instead of one long
list. Each room is a box with its residents, so a commander or staff
member can go room by room and tick the whole room at once.

## Who it is for

- Floor commanders.
- BAM - Kabid Sisfo, Pengelola Asrama and BAM - BPHK, when they fill a
  floor from Penghitungan kehadiran.

## What should happen

- When a commander opens "Presensi lantai", or staff pick a floor in
  Penghitungan kehadiran, then the residents show as one box per room,
  in room-number order. Each box has the heading "Kamar (nomor)" with
  "(n) dari (m) hadir", and each resident has name, NIM and a "Hadir"
  box.
- When they press "Hadir semua" on a room, then every resident of that
  room is ticked. When all are already ticked, the button reads
  "Kosongkan" and unticks them.
- When they tick or untick, then the room's count and the floor's total,
  "(n) dari (m) hadir", update at once.
- When they press "Simpan", then it saves the whole floor exactly as
  before: same rules, same messages, same log.
- When the floor has no participants, then it says "Belum ada peserta di
  lantai ini."
- When this is used on a phone, then the boxes stack in one column and
  each resident is one row, with no sideways scroll. On a wide screen the
  boxes sit side by side.

## Not included

- Any change to who may fill, the rotation, or how the result counts.
- Searching residents by name.

## Decided while building, because the spec did not say:

- The floor's total reads "Total lantai: (n) dari (m) hadir", on one
  line above the boxes.
- In each box the room's count and its "Hadir semua" or "Kosongkan"
  button sit beside the heading "Kamar (nomor)".

## Steps

- [x] 1. Presensi lantai shows one box per room, with the counts per room
  and for the floor.
- [x] 2. "Hadir semua" and "Kosongkan" per room.
