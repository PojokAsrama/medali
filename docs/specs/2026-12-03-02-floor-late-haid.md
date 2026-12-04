# Telat, Haid and Mandi wajib on Presensi lantai

Depends on: BAM - Kordum
Group: Asrama

## What we want

Floor commanders can mark more than Hadir: Telat for those who came late,
and on prayer activities Haid (Cipta Bakti) and Mandi wajib (Dana Rakca).
Haid and Mandi wajib count like Izin. Only the people who need to know
see the real reason; everyone else sees "Izin".

## Who it is for

- Fill: floor commanders, BAM - Kordum, BAM - Kabid Sisfo, Pengelola
  Asrama and BAM - BPHK, as today.
- See Haid and Mandi wajib as they are: the commanders of that floor on
  that date, Kordum of that dorm, Kabid Sisfo, Pengelola Asrama and BAM -
  Kesehatan.
- Residents, who see their own status.

## What should happen

- When Pengelola Asrama or BAM - BPHK adds or changes an activity with
  "Presensi oleh komandan lantai", then the form has two boxes, "Boleh
  Haid" and "Boleh Mandi wajib".
- When this change arrives, then existing prayer activities with
  "Presensi oleh komandan lantai" get "Boleh Haid", and Ibadah pagi also
  "Boleh Mandi wajib".
- When a commander opens Presensi lantai, then each resident has a choice
  of Hadir, Telat or Tidak hadir. "Hadir semua" still sets Hadir.
- When Telat is saved, then it counts as Hadir, and "Telat" shows in
  Rincian and Riwayat.
- When the activity has "Boleh Haid", then residents of Cipta Bakti also
  have the choice Haid.
- When the activity has "Boleh Mandi wajib", then residents of Dana Rakca
  also have the choice Mandi wajib, at most 2 times per resident per
  month. Once used up the choice is switched off, and a hand-made save is
  refused by the server. Confirmed by a check.
- When Haid or Mandi wajib is saved, then it counts as Izin: neither
  Hadir nor Tidak hadir.
- When anyone not allowed to see it opens Rincian, Riwayat or Presensi
  lantai, then the resident shows as "Izin". The server never sends them
  the real reason. Confirmed by a check.
- When a resident opens their own Riwayat, then they see their own
  status: Telat, Haid or Mandi wajib.
- When a resident or another role sends a hand-made Haid or Mandi wajib,
  then the server refuses it. Confirmed by a check.

## Not included

- Catatan Haid (tracking of cycles).
- The apel report.
- Violations from Telat.

## Decided

1. Those who see Haid and Mandi wajib as they are: the commanders of that
   floor on that date, Kordum of that dorm, Kabid Sisfo, Pengelola Asrama
   and BAM - Kesehatan. BAM - BPHK and all others see "Izin".
2. Telat counts as Hadir, with the label Telat.
3. Mandi wajib: at most 2 times per resident per calendar month.
4. "Boleh Haid" and "Boleh Mandi wajib" are boxes on the activity form;
   existing prayer activities are filled as above.
5. Only those who may fill that floor's Presensi lantai may set Haid or
   Mandi wajib. Residents cannot set it for themselves.

Decided while building, because the spec did not say:

6. "Boleh Haid" and "Boleh Mandi wajib" show on the form only while
   "Presensi oleh komandan lantai" is ticked, and are kept off without it.
7. A prayer activity is one of Kategori Ibadah. Ibadah pagi is such an
   activity for Islam whose name holds "pagi" or "Subuh"; no activity of
   the sample data is named so.
8. On the preview, Sholat Maghrib berjamaah and today's Sholat Dhuhur
   berjamaah have both boxes, so Haid and Mandi wajib can be tried. The
   three days before today have a filled Sholat Maghrib with a few Telat,
   Haid and Mandi wajib, entered as BAM - BPHK.
9. "Hadir semua" turns those Tidak hadir in the room into Hadir and keeps
   Telat, Haid and Mandi wajib; "Kosongkan" shows once nobody in the room
   is Tidak hadir and makes them all Tidak hadir.
10. The month of the Mandi wajib limit is that of the activity's date. A
    floor saved again does not count its own Mandi wajib twice.
11. Approved leave over an activity where a resident is already Haid or
    Mandi wajib changes nothing: they stay Izin.
12. BAM - BPHK fills floors as before, but a kept Haid or Mandi wajib
    shows to them as "Izin", which they may leave as it is; they cannot
    choose Haid or Mandi wajib. Anyone who sees the real reason may also
    choose it, on the floors where they see it.
13. Telat is not hidden: it shows to everyone who sees Rincian.

## Steps

- [x] 1. The boxes "Boleh Haid" and "Boleh Mandi wajib" on the activity
  form, with existing prayer activities filled.
- [x] 2. The choice Hadir, Telat or Tidak hadir on Presensi lantai, with
  how each counts.
- [x] 3. Haid and Mandi wajib, with the monthly limit, and its checks.
- [x] 4. The real reason is sent only to those allowed, and others get
  "Izin", with its checks.
- [x] 5. Telat, Haid, Mandi wajib and Izin shown in Rincian and Riwayat.
