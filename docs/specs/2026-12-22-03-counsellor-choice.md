# Student picks a Konselor when registering for counselling

Depends on: Konselor on duty on Konseling (merged)
Group: Konseling

## What we want

When a student registers for voluntary counselling, they pick the
Konselor they want from those on duty on the day they chose, or
"Siapa saja yang tersedia". A request for a named Konselor is answered
by that Konselor; a free request by any Konselor, as today.

## Who it is for

- Mahasiswa: picks a Konselor when registering.
- Konselor: sees for whom each request is, and answers their own.

## What should happen

- When a student opens "Daftar konseling sukarela", then they see
  "Konselor" after "Jam", with "Siapa saja yang tersedia" first and
  chosen, then each Konselor on duty on the weekday of "Tanggal yang
  diinginkan", by name.
- When they change the date, then the list follows the new weekday at
  once; a Konselor chosen who is not on duty on the new day is
  unchosen, and "Siapa saja yang tersedia" is chosen.
- When no Konselor is on duty on that day, then only "Siapa saja yang
  tersedia" is offered, with the line "Tidak ada konselor yang
  bertugas pada hari itu."
- When they send the form with a Konselor, then the request keeps that
  Konselor, and their own card shows "Konselor yang dipilih" with the
  name; with "Siapa saja yang tersedia" the card shows that instead.
- When the Konselor sent is not on duty on that weekday, or is not a
  Konselor, then the registration is refused with "Konselor ini tidak
  bertugas pada hari itu. Pilih konselor lain." and nothing is kept.
  Confirmed by a check.
- On "Jadwal konseling", every Konselor sees each voluntary request,
  with "Untuk: <nama>" on a request for a named Konselor and "Untuk:
  Siapa saja" on a free one.
- When the named Konselor opens their request, then they see "Setujui
  waktu ini" and "Usulkan waktu lain", as today.
- When another Konselor opens it, then they see neither, and the line
  "Hanya <nama> yang dapat menyetujui atau mengusulkan waktu."; a
  hand-made press of theirs is refused by the server. Confirmed by a
  check.
- On a free request any Konselor may approve or propose, as today.
- When the named Konselor no longer holds the role Konselor, then the
  request is treated as free, so it is never left without anyone to
  answer it.
- Every step after a time is agreed (moving it, Selesai, Tidak hadir,
  cancelling) stays as today, for any Konselor.
- Penugasan and Pemanggilan offer no choice of Konselor, as today.
- Requests sent before this change are free.
- When opened on a phone, then "Konselor" is one field under the date
  and hour, and "Untuk" is a line of the card.

## Not included

- Hours of duty: any hour on a day on duty may be picked.
- Changing the chosen Konselor after sending, by the student or staff.
- Sharing out free requests among the Konselor.
- The evaluation recap per Konselor (its own spec).

## Open questions

None.

## Steps

- [ ] 1. A voluntary request keeps the Konselor chosen, or none for
  "Siapa saja yang tersedia"; the registration checks the Konselor is on
  duty that weekday; sample data has requests of both kinds.
- [ ] 2. "Konselor" on "Daftar konseling sukarela", following the date,
  and "Konselor yang dipilih" on the student's own card.
- [ ] 3. "Untuk" on "Jadwal konseling", and only the named Konselor may
  approve or propose on a named request.
