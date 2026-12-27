# Clear violations whose appeal BAM accepted

Depends on: Violation file kept as BAM gives it; Zones and SP by the BAM
handbook
Group: Asrama

## What we want

BAM vercel accepts appeals until 21:00 of the day after the announcement,
while its violation file reaches Medali on the evening of the announcement.
So an appeal can be accepted after the violation is in Medali. Such a
violation is cleared: its points no longer count, and its trace stays.

## Who it is for

- Clear and undo: Pengelola Asrama, BAM - KI and BAM - Kabid Sisfo, only
  for violations from a BAM file, never their own.
- See it: those who see dorm violations today, and residents their own.

## What should happen

- When one of the three presses "Putihkan (advokasi diterima)" on a
  violation from a BAM file and gives a reason, then it shows Diputihkan
  and its points leave the recap, the zone and the SP count.
- When they pick the CSV of BAM vercel (`id_bam,diterima_pada`), then a
  preview shows what will be cleared and why other rows are skipped: not
  in Medali, cleared already, reduced, or their own. "Simpan" clears the
  ready rows, all or none.
- When one was cleared by mistake, then "Batalkan" makes it count again.
  Who, when and why stay in the log, for the clearing and its undoing.
- When an old violation file is uploaded again, then a cleared violation
  is skipped. Confirmed by a check.
- When a resident opens Pelanggaran, then theirs says Diputihkan, with
  "advokasi diterima BAM".
- When a violation from a file is announced, then it shows at once as
  Masa advokasi BAM, and its points count from 00:00 two days later.
  Announced Monday, it counts from Wednesday 00:00. Until then it calls
  for no SP.
- When a violation is cleared after an SP of its semester was issued,
  then the SP stays, and Pengelola Asrama sees a note that violations
  were cleared after it.
- When any other role sends a clearing or its undoing by hand, or one of
  the three sends their own violation or one from the form, then the
  server refuses it. Confirmed by a check.

## Not included

- Withdrawing an issued SP.
- Violations entered by the form; their appeals stay in Medali.
- Any change to "Kurangi" and "Hapus (salah input)".

## Decided

1. Clearing is apart from "Hapus (salah input)": a removed violation frees
   its id_bam, so an old file would bring it back.
2. The CSV holds no name, NIM or appeal text, which could hold health
   data. The reason of its rows is "Advokasi diterima di BAM".
3. This replaces decision 2 of "Violation file kept as BAM gives it".

## Steps

1. [x] Points of a file violation count from 00:00 two days after its
       announcement.
2. [x] Clear one violation and undo it.
3. [x] Clear many from the CSV, with its preview.
4. [x] The history of clearings, the resident's view and the note on an
       SP.
5. [ ] Sample data.
