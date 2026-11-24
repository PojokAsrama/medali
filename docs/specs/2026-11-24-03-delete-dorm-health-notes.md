# Delete dorm health notes

Depends on: Dorm health notes, Dorm health status
Group: Asrama

## What we want

On Asrama › Kesehatan, each row of "Mahasiswa asrama yang sakit" gets a
"Hapus" button. It removes all of that student's health notes and their
Status, so notes saved by mistake, or for the wrong student, can be
taken away. The app asks first. The notes are marked as removed, not
erased, as the building rules require.

## Who it is for

- Delete: Kepala Unit, BAM - Kesehatan and Pengelola Asrama.
- Every other role that sees the list: no button.

## What should happen

- When one of the three roles opens Kesehatan, then each row with a
  note or a Status left shows "Hapus"; on a phone it fits the card.
- When they press "Hapus", then a question names the student; "Batal"
  changes nothing.
- When they confirm, then all the student's health notes and their
  Status are removed, a message names the student, and the numbers at
  the top count again. The row leaves the list, unless the student is
  still listed because of the fitness test result or a "Potensi
  kesehatan mental" mark; then the row stays, without "Hapus".
- When the notes are removed, then they no longer show on Penilaian
  jasmani, Profil saya or Dashboard asrama, and "Catatan kesehatan"
  starts empty for that student.
- When the notes are removed, then they stay in the database marked as
  removed, with who removed them and when. Confirmed by a check.
- When another role sends a delete by hand, or names a student not in
  the list, then the server refuses it. Confirmed by a check.
- When "Hapus" is confirmed twice, or two people delete at once, then
  the second is told it is already gone. Confirmed by a check.

## Not included

- Undoing a delete on screen.
- Deleting one note while keeping the others.

## Decided

1. "Hapus" removes all of the student's notes, not only the latest.
2. Removal is a mark with who and when; nothing is erased.
3. The Status is cleared with the notes.
4. "Hapus" shows only on rows with a note or a Status left. A resident
   listed only because of the fitness test result or a "Potensi
   kesehatan mental" mark stays on the list without "Hapus", as those
   are not health notes.

## Steps

- [x] 1. Notes and Status can be marked as removed, with who and when;
  removed ones are left out everywhere.
- [x] 2. The right to remove notes added to the permission list for the
  three roles, with its checks.
- [x] 3. The "Hapus" button, its question and its message on the list.
