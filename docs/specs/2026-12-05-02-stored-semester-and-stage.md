# Stored semester and stage

## What we want

Since Semester and Tahapan came in, every page works out each student's
current Semester and Tahapan again by counting the academic periods for
that student. On medali.site this used up the database's memory, and the
database was shut down 7 times in ten minutes. The app keeps each
student's current Semester and Tahapan as they are today, and moves them
on once when a new academic period begins, so pages only read them.

## Who it is for

- Every role. Nothing changes on screen; pages stay light and keep
  working.

## What should happen

- When anyone opens Asrama, the Dashboard, Kurikulum, Mahasiswa or Profil
  saya, then the Semester, Tahapan, dorm and numbers shown are the same as
  before this change.
- When the first page is opened on or after the first day of a new
  academic period, then each Aktif student moves on once: Semester up by
  one, the next Tahapan after two semesters in it, Semester 8 and
  Pematangan the last. Students who are not Aktif do not move. No
  scheduled job at Render is needed.
- When pages are opened again in the same period, then nobody moves on a
  second time.
- When Kepala Unit changes the start day of a period that has already
  begun, or removes it, then the students who moved on stay where they
  are; Kepala Unit fixes any student by hand in Pengguna mahasiswa. A
  period that has not begun yet moves nobody.
- When Kepala Unit sets a Semester and Tahapan by hand or from the student
  file, then the values entered are kept, and move on from the next period
  that begins.
- When this change goes live, then each student's kept values are their
  current Semester and Tahapan of today, and nobody moves twice.
- When a page reads many students, then the database no longer counts
  academic periods for each student. A check confirms this.

The pages are tried on the Render preview, with sample data. The move-on
and the lighter reads are confirmed by checks.

## Not included

- Making the database larger at Render: the owner decides that apart.
- Hiding students' email addresses in the app's log: a next spec.
- Past periods still go by angkatan, as in the earlier spec.

## Open questions

None.

## Steps

1. [x] Keep each student's current Semester and Tahapan, filled once from
   today's values.
2. [x] Move Aktif students on once when the first page of a new academic
   period is opened.
3. [x] Make the dorm rule, the Dashboard, Kurikulum, PPKS activities and
   the student pages read the kept values.
4. [x] Write in the lasting docs how a student's Semester and Tahapan move
   on.
