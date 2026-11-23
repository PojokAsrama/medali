# Dorm health status

Depends on: Dorm health notes
Group: Asrama

## What we want

On Asrama › Kesehatan, the list "Mahasiswa asrama yang sakit" gets a
column Status, showing where the resident is being cared for now:
Sembuh, Rawat Mandiri, Isolasi Asrama, Isolasi Poliklinik, Rawat Inap
Puskesmas, Rawat Inap Rumah Sakit. Pengelola Asrama, Kepala Unit and
BAM - Kesehatan can change it at any time, so the dorm knows where each
sick resident is.

## Who it is for

- Change the status: Pengelola Asrama, Kepala Unit and BAM - Kesehatan.
- See the column and the filter: every role that already sees the list
  (Kepala Unit, BAM - Kesehatan, Pengelola Asrama, BAM - BPHK, and
  Pengasuh for their own mentees).

## What should happen

- When a role that sees the list opens Kesehatan, then each row shows
  Status; a resident with none yet shows "Belum diisi".
- When Pengelola Asrama, Kepala Unit or BAM - Kesehatan picks a status
  on a row, then it is saved at once, a message names the student and
  the new status, and the row shows it after reload.
- When any other role sees the list, then Status is plain text with no
  choice.
- When a resident is marked Sembuh, then they stay in the list, as the
  list follows the illness history.
- When someone picks a status in the new filter "Status" (with "Semua
  status" and "Belum diisi"), then the list shows only those residents,
  25 per page; with no match it shows the usual empty text.
- When a role not allowed sends a status change by hand, or an allowed
  role sends a value outside the six or a student outside the list,
  then the server refuses it. Confirmed by a check.
- When the status changes, then who changed it and when is kept.
  Confirmed by a check.
- When Direktur or Ketua Program Studi opens the tab, then they still
  see numbers only, with no status.
- When the list is seen on a phone, then Status and its choice fit the
  card.

## Not included

- Status on Dashboard asrama, Penilaian or Profil saya.
- Counting residents by status.

## Decided

1. The status belongs to the resident, one at a time, changeable at
   any time; it is not part of a health note.
2. Sembuh does not take a resident off the list.

## Steps

- [x] 1. The status record, its six values and sample statuses.
- [x] 2. The right to change the status added to the permission list,
  with its checks.
- [x] 3. The Status column on the list, and the choice for the three
  roles.
- [x] 4. The Status filter on the list.
