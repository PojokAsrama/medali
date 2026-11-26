# BAM - Kabid Sisfo and rotating floor commanders

Depends on: Floor commander prayer attendance (trial)
Group: Asrama

## What we want

A new role, BAM - Kabid Sisfo, with the rights of BAM - BPHK. The
commander room of each floor changes every day to the next room on that
floor of the same dorm, starting on 26 Nov 2026 from rooms 212, 312,
413, 512, 612, 712, 812 (Cipta Bakti) and 235, 334, 434, 534, 634, 734,
835 (Dana Rakca). Kabid Sisfo and Pengelola Asrama can change the
commander room of a floor on any date, and the rotation goes on from the
room chosen. Kabid Sisfo, Pengelola Asrama and BAM - BPHK can also fill
the Presensi lantai of any floor.

## Who it is for

- Change the commander rooms: BAM - Kabid Sisfo and Pengelola Asrama.
- Fill the Presensi lantai of any floor: BAM - Kabid Sisfo, Pengelola
  Asrama and BAM - BPHK.
- Floor commanders: the residents of a floor's commander room on that
  date.
- Read only: every other BAM role, who see the commander rooms.

## What should happen

- When the owner opens Pengguna, then BAM - Kabid Sisfo can be given like
  any other role. A sample account holds it on the preview.
- When Kabid Sisfo opens Kegiatan asrama, then they have what BAM - BPHK
  has, and also the tab "Komandan lantai".
- When anyone allowed opens "Komandan lantai", then they see one date
  with ‹ and ›, and per dorm, Cipta Bakti and Dana Rakca, each floor from
  2 to 8 with its commander room on that date, for example "Lantai 2 ·
  Kamar 213".
- When a day passes, then each floor's commander room moves to the next
  room with residents on that floor, in number order, and after the last
  room back to the first. Empty rooms are skipped. For example 212 on 26
  Nov, 213 on 27 Nov.
- When Kabid Sisfo or Pengelola Asrama presses "Ganti" on a floor and
  picks a room of that floor, on a date from today on, then that room is
  the commander room on that date and the next days go on from it. Only
  rooms with residents on that floor are offered.
- When BAM - BPHK or another BAM role opens "Komandan lantai", then they
  see the rooms without "Ganti". When they send a hand-made change, then
  the server refuses it. Confirmed by a check.
- When a commander room changes, then on that date only the residents of
  the new room see "Presensi lantai"; the old room's residents no longer
  do.
- When Kabid Sisfo, Pengelola Asrama or BAM - BPHK opens "Penghitungan
  kehadiran" on an activity with the box, then they pick a dorm and a
  floor and see the same list as that floor's commander, with "Hadir"
  boxes and "Simpan". The same rules for the date and start time apply.
- When one of them saves a floor, then it counts at once, as a
  commander's save does. Staff see who saved it last, and a later change
  is logged.
- When another BAM role opens the same panel, then it still says
  "Presensi diisi oleh komandan lantai." and offers nothing to tick. A
  hand-made save by them is refused. Confirmed by a check.
- When a change of commander room is made, then it is kept with who made
  it and when.
- When this is used on a phone, then each floor is one row, with no
  sideways scroll.

## Not included

- Changing the start rooms of 26 Nov 2026.
- Showing the commander on Profil saya or Dashboard asrama.
- Grouping Presensi lantai by room (a separate spec).
- Removing activities for BAM - BPHK and Kabid Sisfo (a separate spec).

## Decided

1. A floor's commander room on a date is worked out from the last fixed
   room of that floor on or before the date: the start of 26 Nov 2026,
   or a choice by Kabid Sisfo or Pengelola Asrama. It moves one room per
   day through that floor's rooms with residents.
2. A date before today cannot be changed.
3. BAM - Kabid Sisfo is a role of its own, given in Pengguna by the
   owner. No real person's name goes into the app, the sample data or
   this repo.
4. All residents of a commander room are commanders, so roommates can
   stand in for each other.

Decided while building, because the spec did not say:

5. The start rooms of 26 Nov 2026 stay fixed in the app, as they never
   change. Each later choice is kept on its own and never changed; of
   two for one floor and date, the later one counts.
6. A room has residents on a date when a resident of that dorm has a
   place in it then. A kakak pendamping's own room does not count by
   itself.
7. "Komandan lantai" is a fourth choice beside Jadwal harian, Kegiatan
   rutin and Kegiatan non rutin. Every BAM role and Pengelola Asrama
   see it; the spec names no other role.
8. In "Penghitungan kehadiran" staff pick the floor from one row of
   floors per dorm. Pengelola Asrama, who does not count BAM's
   activities, is offered there only the activities the floor
   commanders fill.

## Steps

- [x] 1. The role BAM - Kabid Sisfo is added, with the rights of BAM -
  BPHK and a sample account, with its checks.
- [x] 2. The start rooms of 26 Nov 2026 and later choices are kept, and
  each floor's commander room on a date is worked out by rotation, with
  its checks.
- [x] 3. Presensi lantai uses the commander room of the date instead of
  the fixed list.
- [x] 4. The tab "Komandan lantai" shows each floor's commander room per
  date.
- [x] 5. Kabid Sisfo and Pengelola Asrama change a floor's commander room
  with "Ganti".
- [x] 6. Kabid Sisfo, Pengelola Asrama and BAM - BPHK fill the Presensi
  lantai of any floor from Penghitungan kehadiran, with its checks.
