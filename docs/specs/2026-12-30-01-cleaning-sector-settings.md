# Cleaning sector settings

Depends on: Weekly rolling cleaning sectors
Group: Asrama

## What we want

Staff set the cleaning places (sectors) of a floor by hand, one for every
occupied room, and decide how they move. Every occupied room holds exactly
one place, and no room cleans the same one all the time. A button gives
the places of a floor out again by chance.

## Who it is for

Pengelola Asrama, BAM - BPHK, BAM - Kerumahtanggaan and BAM - Kabid Sisfo.
Everyone else who sees the screen only sees it.

## What should happen

- When one of the four presses "Atur sektor lantai (n)", then they see one
  row for every room with students of that floor, with what it holds now
  and a box for the name of its place, and "12 dari 14 kamar sudah punya
  sektor" above it.
- When a box is empty, a name is used twice, or a place of the floor has
  no room, then it says so and "Simpan sektor" stays off.
- When they save, then the new order starts at the next move, the date is
  shown, and today's duties stay as they are. On a floor without running
  places it starts the next day, or on the start staff set there before.
- When a place gets a new name in the table, then the screen says that its
  duties of today and before show the new name too.
- When the places or rooms of the floor change while the table is open,
  then the table is made anew, and an older one is refused.
- When a place has a start that is still to come, then it stays in the
  room it has now until then, or in a free one when that room empties or
  the place goes to another floor.
- When they press "Acak", then the places go to other rooms by chance, no
  room gets the one it holds now (unless the floor has one room), and it
  can be pressed again. Nothing changes until "Simpan sektor".
- When one of the four opens "Perpindahan sektor", then for each dorm they
  pick when places move (every day, or a day of the week), forward or
  backward by room number, and how many rooms, 1 to 20 or the usual 7 or
  5. They see what one room would clean in the next four rounds.
- When the number of rooms picked would leave some rooms without some
  places on a floor, then the screen says so and the nearest number that
  does not is used on that floor.
- When they save, then it starts on the next day that fits, places go on
  from the rooms they are in, and who set it and when is kept.
- When cleaning is turned off on a day with a "Pembersihan ulang" nobody
  did yet, then that one moves to the first free day after it, and the
  answer says how many moved.
- When anyone else sends a hand-made change, then the server refuses it.
  Confirmed by a check.
- When this is used on a phone, then it fits with no sideways scroll.

## Not included

- Residents sending photos from their own tab, and violations for cleaning
  late or not at all: the next piece of work.
- An order of places staff arrange one after the other.
- Settings per floor.

## Decided

1. The direction is forward or backward by room number with a number of
   rooms, not an order of places arranged by hand.
2. The settings hold for a whole dorm.
3. A repeat with photos, or one that is judged, stays on its day.

## Steps

- [x] 1. How places move, per dorm, with its checks.
- [x] 2. The table of a floor, one place per occupied room, with its
  checks.
- [x] 3. "Acak" with what it gives before it is kept, with its checks.
- [x] 4. Four rounds shown ahead, and the jump used on each floor.
- [x] 5. Repeats move past days off, with its checks.
