# Dashboard sick residents

Depends on: Dorm health status
Group: Asrama

## What we want

On Asrama › Dashboard asrama, under the counts of "Kesehatan jasmani
penghuni", a table "Mahasiswa asrama yang sedang sakit" lists the
residents who are sick now: everyone on the list "Mahasiswa asrama yang
sakit" of Kesehatan, except those whose Status is Sembuh. Columns:
Mahasiswa, Kamar, Pengasuh, Kategori, Status, Riwayat penyakit, Catatan.

## Who it is for

The roles that already see names in "Kesehatan jasmani penghuni": Kepala
Unit, Pengelola Asrama, BAM - BPHK and BAM - Kesehatan.

## What should happen

- When one of these roles opens Dashboard asrama, then the table shows
  under the counts of "Kesehatan jasmani penghuni", with the seven
  columns, written as Kesehatan writes them.
- When a resident's Status is Sembuh, then they are not in the table;
  when it changes to another status, then they show again after reload.
- When a resident's Status is "Belum diisi", then they are in the table.
- When the table is read, then the heaviest category comes first
  (Perlu tindak lanjut medis, then Perlu perhatian, then the rest), and
  within one category by name, 25 per page, with a link "Lihat semua"
  to Asrama › Kesehatan.
- When nobody is sick now, then the table says "Tidak ada mahasiswa
  asrama yang sedang sakit."
- When Direktur or Ketua Program Studi opens Dashboard asrama, then they
  still see numbers only, with no table.
- When a role not allowed asks for the table by hand, then the server
  sends no names. Confirmed by a check.
- When the table is seen on a phone, then each row fits as a card.

## Not included

- Changing Status or writing a note from Dashboard asrama; that stays
  on Kesehatan.
- The main Dashboard, which keeps numbers only.
- New counts or charts, and filters (Dashboard asrama has none).

## Decided

1. Dashboard asrama, not the main Dashboard, as names may already show
   there.
2. Only Sembuh is left out; "Belum diisi" stays in.
3. 25 per page, with a link to Kesehatan.
4. Heaviest category first, then by name.
5. The table covers every resident the account may see there, as
   Dashboard asrama has no filter.

## Steps

- [x] 1. Read the residents who are sick now, not Sembuh, in that order
  and 25 per page, only for the roles allowed, with checks.
- [x] 2. The table on Dashboard asrama, with its paging, the empty text,
  the link to Kesehatan and the phone layout.
