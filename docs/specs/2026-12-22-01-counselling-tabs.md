# Tabs on Konseling

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

Konseling holds many parts one under the other, which makes it long for
Konselor. Split the staff side into tabs: "Kalender", "Daftar
Mahasiswa", "Publikasi Kesehatan Mental" and "Evaluasi". The tab
"Publikasi Kesehatan Mental" gets a new list of the students whose data
is published now. A later spec adds the tab "Pengaturan".

## Who it is for

- Konselor: all four tabs.
- Kepala Unit: "Evaluasi" only.
- Mahasiswa: no tabs; their Konseling stays as it is.

## What should happen

- When Konselor opens Konseling, then they land on "Kalender" and see the
  row of tabs "Kalender", "Daftar Mahasiswa", "Publikasi Kesehatan
  Mental" and "Evaluasi".
- When they look at "Kalender", then they see the notice "Keadaan
  darurat.", "Rujukan potensi kesehatan mental dari asrama" and "Jadwal
  konseling", with their filters and pages working as before.
- When they look at "Daftar Mahasiswa", then they see the notice,
  "Persetujuan konseling", "Publikasi data kesehatan mental" and "Daftar
  mahasiswa", working as before, "Buka" included.
- When they press "Tindak lanjuti" on a referral in "Kalender", then
  "Daftar Mahasiswa" opens with that student picked in "Persetujuan
  konseling".
- When they look at "Publikasi Kesehatan Mental", then they see "Daftar
  Mahasiswa yang Dipublikasikan": each student whose data is published
  now, with the columns Mahasiswa, Dipublikasikan untuk, Tingkat and
  Tanggal publikasi, the latest first, in pages.
- When no data is published, then the list says so in one line.
- When they press "Buka" on that list, then "Daftar Mahasiswa" opens with
  that student picked.
- When a publication is withdrawn, then the student leaves the list.
- When they look at "Evaluasi", then they see "Rekap Evaluasi Konseling"
  with its semester choice, as before.
- When Kepala Unit opens Konseling, then they land on "Evaluasi" and see
  no other tab.
- When Mahasiswa opens Konseling, then they see their own Konseling as
  before, with no row of tabs.
- When anyone else asks for a tab by its address, or Kepala Unit asks for
  a Konselor tab, then it is refused. Confirmed by a check.
- When opened on a phone, then the tabs and each list fit the screen,
  the list shown as cards.

## Not included

- The tab "Pengaturan" and the list of Konselor on duty: the next spec.
- A month calendar on "Kalender".
- Any change to what the parts do, only where they are.

## Open questions

None.

## Steps

- [x] 1. Konseling gets the tabs "Kalender", "Daftar Mahasiswa" and
  "Evaluasi" for Konselor and Kepala Unit, each with its parts moved;
  Mahasiswa keeps the page without tabs.
- [x] 2. "Tindak lanjuti" on "Kalender" opens "Daftar Mahasiswa" with the
  student picked.
- [ ] 3. The students whose data is published now are read, latest
  first, in pages, for Konselor only.
- [ ] 4. The tab "Publikasi Kesehatan Mental" with "Daftar Mahasiswa yang
  Dipublikasikan" and its "Buka".
