# Faster Dashboard asrama

## What we want

Dashboard asrama takes 5 to 12 seconds to open on medali.site, while most
other Asrama tabs take under 2. Each time it opens, the database works out
which dorm every student lives in again, inside about a dozen questions,
and nothing shows until the slowest one is done. This work finds the
residents once per opening and shows each panel as soon as it is ready.
The numbers do not change.

## Who it is for

Every role that can open Dashboard asrama.

## What should happen

- When anyone opens Dashboard asrama, with any Asrama choice and any page
  of Kehadiran kegiatan, then every number, list and panel is the same as
  before.
- When it opens, then the dorm each student lives in is worked out once,
  and the date the dorm rule uses is read once (confirmed by a check).
- When it opens, then the title, the tabs and the Asrama choice show
  first, and each panel follows when its own numbers are ready.
- When a panel is still loading, then a placeholder of about the same size
  holds its place, on a laptop and on a phone.
- When one panel fails, then it says so and what to do next, and the other
  panels still show.
- When staff pick another Asrama, then no number of the earlier choice
  stays on screen as if it belonged to the new one.
- When a role with fewer rights (for example Ketua Program Studi) opens
  it, then it still counts only the students it may see, and sees names
  only where it has the right to.
- When it is opened on the Render preview before and after this change,
  then both times are written in the PR, and the "after" time is at most
  half.

## Not included

- Storing the dorm each student lives in permanently.
- Keeping counted numbers for later openings.
- A larger database. This is decided after medali.site is measured again
  once this work is merged.
- The other Asrama tabs and the main Dashboard menu.

## Open questions

None.

## Steps

1. [x] Read the date the dorm rule uses once for the whole tab.
2. [x] Find the residents of the chosen dorms once per opening, and let
   every panel count from that.
3. [x] Show each panel when it is ready, with its placeholder and its
   message when it fails.
