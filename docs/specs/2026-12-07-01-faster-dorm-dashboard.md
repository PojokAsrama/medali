# Faster Dashboard asrama

## What we want

Dashboard asrama opens about three times slower than the other Asrama tabs
(about 0.6 s against 0.2 s on the preview). Each time it opens, the
database works out which dorm every student lives in again inside about a
dozen separate questions. This work works that out once per opening and
lets every panel use the result, without changing anything the screen
shows.

## Who it is for

Every role that can open Dashboard asrama.

## What should happen

- When anyone opens Dashboard asrama, with any Asrama choice and any page
  of Kehadiran kegiatan, then every number, list and panel (penghuni,
  izin, kehadiran, kesehatan jasmani, kesehatan mental, who is out of the
  dorm) is the same as before.
- When Dashboard asrama opens, then the dorm each student lives in is
  worked out once, and the date the dorm rule uses is read once instead
  of twice (confirmed by a check).
- When a role with fewer rights (for example Ketua Program Studi) opens
  Dashboard asrama, then it still counts only the students it may see,
  and sees names only where it has the right to.
- When Dashboard asrama is opened on the preview before and after this
  change, then the time it takes is written in the PR, and the "after"
  time is shorter.

## Not included

- Storing the dorm each student lives in permanently.
- The other Asrama tabs.
- The main Dashboard menu.

## Open questions

None.

## Steps

1. [ ] Read the date the dorm rule uses once for the whole tab, at the
   same time as the other reads that do not need it.
2. [ ] Work out the residents of the chosen dorms once per opening, and
   let every panel count from that, with the same numbers as before.
