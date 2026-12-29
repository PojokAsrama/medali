# Rekap kehadiran on Kelompok pengasuhan

Depends on: nothing beyond what is merged
Group: Pengasuh

## What we want

The table of Kelompok pengasuhan gets the column "Rekap kehadiran" right
after "Anggota". It shows how many of the four mentoring meetings of the
running semester have been held, such as "2/4".

## Who it is for

- Kepala Unit, Direktur / Wakil Direktur, Pegawai UPK and Ketua Program
  Studi (own program). Read only.

## What should happen

- When two attendance lists of a group are saved for the running
  semester, then its row shows "2/4".
- When none is saved, then it shows "0/4".
- When Pengasuh saves the list of another meeting, then the number goes
  up the next time the page is loaded.
- When a new semester begins, then the count starts again from "0/4".
  Confirmed by a check.
- When no academic period is running, then it shows "-". Confirmed by a
  check.
- When the list is opened on a phone, then "Rekap kehadiran" is on the
  card of the group, right after "Anggota".

## Not included

- The share of Hadir, Izin, Sakit or Alpa of each student.
- A filter or an order by this number.
- Any change to the page of a group.

## Open questions

None.

## Decided

1. Pegawai UPK sees the number too, though they may not read the
   attendance lists: it holds no name and no mark.

## Steps

- [x] 1. The meetings held are counted for each group in the running
  semester, with checks.
- [x] 2. The column "Rekap kehadiran" after "Anggota".
