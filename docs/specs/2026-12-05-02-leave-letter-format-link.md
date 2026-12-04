# Leave letter format link

## What we want

BAM - Kabid Sisfo can set one link, "Tautan format surat", on Perizinan
asrama, for example a Google Drive folder with letter templates. When a
resident asks for leave, they see this link under "Lampiran data dukung".
They use it when they have no other supporting document, such as an
assignment letter (ST) or a sick note.

## Who it is for

- BAM - Kabid Sisfo: sets, changes or removes the link.
- Residents who ask for leave: see and open the link.

## What should happen

1. When BAM - Kabid Sisfo opens Perizinan asrama, then at the top of the
   staff view, above the list of requests, they see a box "Tautan format
   surat" with the current link, if any, and can save a new one.
2. When BAM - Kabid Sisfo saves a link that starts with `http://` or
   `https://`, then the box shows it and residents see it from then on.
3. When BAM - Kabid Sisfo saves text that does not start with `http://`
   or `https://`, then it is refused with a message and the link stays as
   it was.
4. When BAM - Kabid Sisfo empties the box and saves, then the link is
   removed and residents see nothing.
5. When a resident opens the leave form and a link is set, then directly
   under "Lampiran data dukung" they see the link, which opens in a new
   tab, with the hint "digunakan untuk perizinan yang tidak memiliki bukti
   dukung ST, surat sakit, dll".
6. When no link is set, then the leave form shows no link and no hint.
7. When any other role opens Perizinan asrama, then they see no box to set
   the link, and a check confirms the app refuses a change from them.
8. When the preview starts with sample data, then a made-up example link
   is set, so a resident sees it on the leave form right away.

## Not included

- Collective leave (its own spec, later).
- More than one link, or a different link per dorm.
- A history of earlier links: only the latest one is kept.

## Open questions

None.

## Steps

1. Keep one "Tautan format surat" in the database, empty to start, plus a
   made-up example link in the sample data.
2. Let BAM - Kabid Sisfo set, change or remove it on Perizinan asrama, and
   refuse it to everyone else.
3. Show the link and its hint under "Lampiran data dukung" on the
   resident's leave form, and nothing when no link is set.
