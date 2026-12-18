# Open and Closed counselling on Daftar mahasiswa

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

On Konseling, "Daftar mahasiswa" starts with the students who registered
last. Each student has a counselling status, "Open" or "Closed", that
Konselor can see, filter on and change with a button at the far right.
This replaces the earlier decision that a counselling case is not closed.

## Who it is for

- Konselor only.

## What should happen

- When Konselor opens "Daftar mahasiswa", then the student with the
  latest registration comes first. A Penugasan or Pemanggilan counts as
  a registration. Students without one come last, by name.
- When they look at a row, then the column "Status" says "Open" or
  "Closed". Everyone already in the list starts as "Open".
- When they press "Tutup sesi", the last button of a row, and confirm,
  then the status becomes "Closed".
- When the student still has an active schedule, then "Tutup sesi" is
  refused, and the message says to finish or cancel the schedule first.
- When a "Closed" student registers again, or is sent a Penugasan or
  Pemanggilan, then the status is "Open" again by itself.
- When Konselor presses "Buka kembali" on a "Closed" row, then the status
  is "Open" again.
- When a colleague changed the status first, then the press is refused
  and the message says so.
- When they pick "Open" or "Closed" in the filter "Status konseling",
  then the list narrows. It works together with the search and the other
  filter, and stays chosen on the next pages.
- When the status changes, then who did it, when, and the status before
  and after are kept in a log that cannot be changed. Confirmed by a
  check.
- When any other role sends a hand-made request to close or reopen, then
  the server refuses it. Confirmed by a check.
- When opened on a phone, then the status and the button are on the
  student's card.

## Not included

- Changing the consent, the session notes or the sharing on closing.
- Telling the student that their counselling was closed.

## Open questions

None.

## Steps

- [x] 1. The status and its log are stored, with sample data, and a new
  registration, Penugasan or Pemanggilan opens it again.
- [x] 2. The latest registration comes first in the list.
- [x] 3. The column "Status", with "Tutup sesi" and "Buka kembali".
- [x] 4. The filter "Status konseling".
