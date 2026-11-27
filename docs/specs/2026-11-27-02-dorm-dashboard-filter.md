# Dorm filter on Dashboard asrama

Depends on: Dorm dashboard
Group: Asrama

## What we want

Dashboard asrama gets a choice of Asrama. It opens on "Asrama Dana Rakca
dan Cipta Bakti", so every number counts only those two dorms; staff can
pick all dorms or a single dorm. What the dashboard shows does not
change.

## Who it is for

The roles that open Dashboard asrama now, with the same limits: Ketua
Program Studi still sees only their own study program.

## What should happen

- When staff open Dashboard asrama, then above the numbers they see the
  choice Asrama: "Asrama Dana Rakca dan Cipta Bakti" (chosen at the
  start), "Semua asrama", "Asrama Wismantara", "Asrama Dana Rakca" and
  "Asrama Cipta Bakti".
- When they pick one, then everything on the dashboard counts only the
  residents of those dorms: the residents, who is out and late, leave
  waiting for verification, attendance of the last 7 days, and the
  lists and details below.
- When they reload or share the page, then the choice stays, as it is
  kept in the address.
- When a choice is picked, then the line under the title names it, for
  example "Rekap kegiatan dan perizinan penghuni Asrama Dana Rakca dan
  Cipta Bakti."
- When an address holds a choice that does not exist, then the page
  opens on the start choice. Confirmed by a check.
- When it is used on a phone, then the choice fits the screen with no
  sideways scroll.

## Not included

- Changing what the panels show or how they look.
- Other filters, such as study program or religion.

Decided while building, because the spec did not say:

- "Semua asrama" counts the residents of the four dorms, like every
  other choice, so a student who lives in no dorm today is no longer
  counted in leave or attendance, even under "Semua asrama".
- "Asrama Wismantara" counts Wismantara Putra and Wismantara Putri
  together.
- The parts that name each dorm, the line under "Penghuni asrama",
  Kehadiran per asrama and the table of Kesehatan jasmani penghuni, name
  only the chosen dorms, so no dorm left out shows as 0 or "-".
- Under "Semua asrama" the line under the title stays as it was:
  "Rekap kegiatan dan perizinan penghuni Asrama Wismantara, Dana Rakca,
  dan Cipta Bakti."
- Picking a choice opens the first page of Kehadiran kegiatan; the page
  links keep the choice. The start choice is left out of the address.

## Steps

- [x] 1. Every number of Dashboard asrama can be counted for the chosen
  dorms, with its checks.
- [x] 2. The choice Asrama shows, starting on "Asrama Dana Rakca dan
  Cipta Bakti".
