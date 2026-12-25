# Violation file kept as BAM gives it

Depends on: Dorm violation file upload
Group: Asrama

## What we want

BAM decides the points and the follow-up of a violation by its own
handbook. The daily file from BAM vercel now carries both, and Medali
keeps them as they are instead of taking them from its own list of
types. A violation from such a file is final, so it opens no Masa
advokasi in Medali.

## Who it is for

- Upload: BAM - KI and BAM - Kabid Sisfo, as today.
- Mahasiswa, Pengelola Asrama and everyone else who sees violations.

## The file

The five columns of today, and two more, both needed:

| column        | example | rule                                  |
|---------------|---------|---------------------------------------|
| poin          | 5       | whole number from 1 to 1,000          |
| tindak_lanjut | TKS     | Binsik, TKS or UPK, in any letter case |

Hukuman follows tindak_lanjut of the row as it follows the type today:
Binsik → Penindakan langsung, TKS → TKS, UPK → Hukuman lainnya
"Ditindaklanjuti UPK".

## What should happen

- When BAM - KI or Kabid Sisfo opens "Unggah berkas", then the columns,
  the note and "Unduh templat CSV" hold poin and tindak_lanjut.
- When they pick a file, then the preview shows the poin and the hukuman
  of the file, also where the type in Medali has others.
- When a row has a poin or tindak_lanjut that is empty or not valid, then
  it is skipped with "Poin tidak valid" or "Tindak lanjut tidak
  dikenali", and the other rows can still be saved.
- When they save, then the recap, the student's points and the SP
  proposals count the points of the file. A later change of the type in
  Medali changes nothing on them.
- When the announcement hour of an uploaded violation has passed, then it
  is Naik ke Pengelola at once, with no Masa advokasi. Before that hour
  it is Terjadwal, as today.
- When a student opens an uploaded violation, then there is no "Ajukan
  advokasi"; it says that advokasi goes through BAM. An appeal sent by
  hand is refused by the server. Confirmed by a check.
- When a violation is entered by the form, then nothing changes: points
  and hukuman as today, and Masa advokasi of 3 hours.
- When a file of the old five columns is picked, then nothing is saved
  and the message names the missing columns.
- When a file is uploaded again, then saved rows are skipped by id_bam,
  as today.

## Not included

- The weekly file of follow-ups that were not carried out: its own spec.
- Any change in BAM vercel.
- Changing the points or follow-up of a violation already saved. A wrong
  one is removed and uploaded again.

## Decided

1. A violation from a BAM file has no advokasi in Medali, only through
   BAM.
2. BAM makes the file once its own appeal time is over. An appeal it
   accepts later is handled in Medali with "Hapus (salah input)".
3. A file of the old five columns is refused, so no row is saved without
   BAM's points. BAM vercel's new export must be live first.

## Steps

1. [x] Read poin and tindak_lanjut from the file, with the template, the
       note and the preview.
2. [ ] Save the points and the hukuman of the file.
3. [ ] No Masa advokasi for uploaded violations, everywhere a status or
       a count is shown.
4. [ ] No "Ajukan advokasi" on them, on the screen and on the server.
