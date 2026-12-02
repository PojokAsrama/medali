# Floor attendance on the day of a repeating activity

## What we want

On "Presensi lantai", pressing Simpan for a repeating activity always fails
with "Presensi lantai hanya dapat diisi pada tanggal kegiatan.", even on the
right day after the activity has started. The save must use the day the
activity is held, not its "Berlaku mulai" date. This applies to both the
floor commander and staff.

## Who it is for

Floor commanders and the staff who fill in floor attendance.

## What should happen

1. When a floor commander opens Presensi lantai for a repeating activity
   held today that has already started, ticks residents and presses Simpan,
   then the attendance is saved and the ticks are still there after the
   page reloads.
2. When staff do the same for a floor on a repeating activity held today,
   then the attendance is saved in the same way.
3. When a one-off activity is filled in on its day, then it still saves as
   before.
4. When a save is sent for a day other than today, then it is still refused
   with the same message (confirmed by a check).
5. A check saves a repeating activity whose "Berlaku mulai" is an earlier
   day, and confirms it is stored under today's date.

## Not included

- Any change to the rules for when a form opens or closes.
- No table change, and no change to the wording on screen.

## Open questions

None.

## Steps

1. [ ] Give the open Presensi lantai form the day the activity is held, and
   have Simpan send that day for both floor commanders and staff, with a
   check for a repeating activity that started on an earlier day.
