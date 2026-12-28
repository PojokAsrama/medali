# Open floor attendance in MEDALI one floor at a time

## What we want

Floor attendance is still filled in the BAM's own web, so it is paused for
students in MEDALI. A switch for each floor opens it on that floor only, so
the move can start with one floor and needs no change to the app.

## Who it is for

- BAM - Kabid Sisfo and Pengelola Asrama turn floors on and off.
- The floor commander of a floor that is on fills its attendance.
- The residents of a floor that is on see their own attendance.

## What should happen

- When the change is merged, then every floor is off and nothing changes.
- When Kabid Sisfo or Pengelola Asrama open "Komandan lantai", then each
  floor shows "Presensi di MEDALI": off, on since a date, or opening on a
  date, with who changed it last and when.
- When one of them picks today or a later date and presses "Nyalakan", then
  the floor is open from that date. Before it, nothing changes.
- When a floor is open, then the student in its commander room that day fills
  "Presensi lantai" of that floor and may make its "Laporan".
- When a floor is open, then each student living on it today sees their
  numbers and Riwayat on "Kegiatan asrama", with no Klarifikasi to send,
  which stays paused.
- When a student moves to another floor, or the commander room moves, then
  what they see and fill follows the room they live in that day.
- When a floor is off, then a request made by hand to fill it, to report it
  or to see one's own attendance is refused.
- When "Matikan" is pressed, then the floor closes at once, also for a form
  already open, and attendance already saved is kept.
- When anyone else tries to change a switch, then they are refused.
- Every change of a switch is kept, with who and when, and is never changed
  or removed.

## Not included

- Anything else that is paused for students: Haid and Mandi wajib on a floor
  filled by its commander, Klarifikasi, Pembersihan asrama, announcements.
- Staff and BAM roles, which keep what they may do today.
- Automatic violations, the apel report's rules, daily officers.

## Open questions

None.

## Steps

1. [x] Keep the switch of each floor with its history, and give the two
   actions back to students on an open floor.
2. [x] Turn floors on and off on "Komandan lantai".
3. [ ] Show a resident of an open floor their attendance without Klarifikasi.
