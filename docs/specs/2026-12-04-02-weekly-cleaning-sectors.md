# Weekly rolling cleaning sectors

Depends on: Cleaning photos sent by the room
Group: Asrama

## What we want

Cleaning duties are made by the app every day, with no click, as BAM
does now. Each place (sector) belongs to one floor of one dorm. In the
first week staff give each place its starting room, by pasting the list
of a floor, and every Monday each place moves on along the rooms with
students of the same floor. Staff only set the hours and turn cleaning
off for holidays or urgent days.

## Who it is for

- Set the places, their floor and starting room, and turn cleaning off:
  Pengelola Asrama, BAM - BPHK, BAM - Kerumahtanggaan and BAM - Kabid
  Sisfo.
- Mahasiswa who live in the dorm, for their own room.

## What should happen

- When one of the four adds or changes a place, then they give its floor
  and the room that holds it in week 1, with the Monday week 1 starts.
- When a day starts (00.00 WIB), then every room with students of each
  dorm has its duty for that day without anyone pressing a button: its
  place for the week.
- The sample data holds the sector names of the current BAM list (the owner allowed them to be public) for both
  dorms, floor by floor, one per room.
- When one of the four pastes the list of a floor, one line per place
  with its name and week-1 room, such as "Musala - 201", then what is
  read shows under the box at once, with the lines that are wrong, and it
  can be corrected before it is saved. A place already there gets its new
  start, the others are added, and nothing is removed. With one wrong
  line nothing is saved.
- When a Monday comes, then every place moves 7 rooms on among the rooms
  with students of its floor, by room number, going round to the first
  room after the last. On a floor whose rooms are a multiple of 7 it
  moves 5, so every room still gets every place (3 on a floor whose rooms
  are a multiple of both, which BAM does not have). Monday to Sunday the
  place stays the same.
- Each floor has as many places as rooms with students, so every room
  holds exactly one place, as in BAM. Kaping, Pelatih, Kowad and kakak
  pendamping rooms and empty rooms are not counted and take no place.
- When a floor's places and rooms with students do not match (a room
  emptied, or a place added), then staff see "Lantai (n): (x) tempat
  untuk (y) kamar" on that floor, and can join two places into one or
  add a place until they match. Until then, a room with no place gets
  "Kamar sendiri".
- When one of the four turns cleaning off for a dorm, with a first and
  last date and a reason (for example "Libur Natal"), then those days
  have no duty, no proof to send and no violation, and residents see
  "Pembersihan libur: (alasan)". A day already started can be turned off
  too, for urgent cases.
- When staff change one duty by hand on a date, then only that date
  changes.
- When a resident opens Pembersihan asrama, then they see "Sektor minggu
  ini: (tempat)" and next week's place.
- When anyone else sends a hand-made change, then the server refuses it.
  Confirmed by a check.
- When this is used on a phone, then it fits with no sideways scroll.

## Not included

- Opening the cleaning tab to residents, and violations for cleaning late
  or not at all: the next piece of work.
- A random draw (replaced by the rolling order BAM uses).
- Shuffling again in the middle of a week.

## Decided

1. Places roll weekly along the rooms with students of the same floor, by
   room number, 7 rooms at a time or 5 when the rooms are a multiple of 7,
   starting from the week-1 room set on screen. This is the order BAM uses
   since 16 December 2026, so a room does not clean bathrooms for weeks
   in a row.
2. Duties are made every day by the app; nobody presses a button.
3. Cleaning can be turned off per dorm for a date range with a reason.
4. Places per floor equal rooms with students; Kaping, Pelatih, Kowad,
   kakak pendamping and empty rooms take no place. A mismatch is shown
   and fixed by joining or adding places.
5. The list of a floor is pasted as text. No Excel or CSV is uploaded.

## Steps

- [x] 1. Floor and week-1 room for each place, joining two places, and
  the BAM sectors as sample data, with its checks.
- [x] 2. The weekly rolling order per floor and the "tempat untuk kamar"
  warning, with its checks.
- [x] 3. Daily duties made by the app, keeping hand changes, with its
  checks.
- [x] 4. Turning cleaning off per dorm for dates with a reason, with its
  checks.
- [x] 5. "Sektor minggu ini" and next week for residents, and "Pembersihan
  libur".
- [x] 6. Moving 7 rooms, or 5, every Monday, with its checks.
- [x] 7. Pasting the places of a floor, with its checks.
