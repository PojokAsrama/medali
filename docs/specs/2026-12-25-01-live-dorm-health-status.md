# A live dorm health status keeps its resident on the list

Depends on: Dorm health status, Delete dorm health notes
Group: Asrama

## What we want

On Asrama › Kesehatan, a resident can leave the list "Mahasiswa asrama
yang sakit" while their Status still says, for example, Isolasi Asrama.
Nobody can then set Sembuh or press Hapus, so the status never ends. A
resident whose Status is anything but Sembuh stays on the list until it
is set to Sembuh or removed.

## Who it is for

- Set Sembuh or press Hapus: Kepala Unit, BAM - Kesehatan and Pengelola
  Asrama.
- See the resident on the list: also BAM - BPHK, and Pengasuh for their
  own mentees.

## What should happen

- When a resident has a Status other than Sembuh and a newer note has no
  category and no illness, then they stay on the list with their Status.
- When their fitness result improves instead, then they stay too.
- When one of the three roles sets such a resident to Sembuh, then it is
  saved and a message names them. The resident leaves the list if nothing
  else keeps them there.
- When one of the three roles confirms Hapus on such a resident, then
  their Status and notes are removed and they leave the list in the same
  way. A second Hapus is told it is already gone.
- When a resident stays only because of their Status, then "Sakit atau
  punya riwayat penyakit" counts them. "Perlu perhatian" counts them only
  if that is their category. Direktur and Ketua Program Studi get the
  same numbers, still without names.
- When someone searches or filters, then these residents are found like
  any other, also by Status.
- When a role reads the list, then the line under its title also names
  residents with a Status that is not yet Sembuh.
- When Dashboard asrama or the health recap of all students on Penilaian
  is opened, then its numbers and names are as before. Confirmed by a
  check.

## Not included

- Changing or ending a Status automatically.
- Status on Dashboard asrama or Penilaian.
- The address the BAM web reads.

## Decided

1. A resident listed only for "Potensi kesehatan mental" who also has a
   live Status is seen by BAM - BPHK too, with the Status only and nothing
   about the mark.

## Steps

- [x] 1. A live Status keeps the resident on the list, in its numbers and
  within reach of Sembuh and Hapus, with checks.
- [x] 2. The line under the list's title names them.
