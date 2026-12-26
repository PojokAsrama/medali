# Dorm schedule, daily and weekly

Depends on: Menu ringkas mahasiswa (merged)
Group: Asrama

## What we want

Jadwal harian becomes easier to read. It tells at once what is going on
now and what comes next, shows the day in order of time with a colour for
each Kategori, and gets a second look, Mingguan, with Senin to Minggu
side by side like the official schedule.

## Who it is for

- Mahasiswa who live in the dorm, on Presensi.
- Every staff role that opens Kegiatan asrama today. Nobody gains or
  loses a right.

## What should happen

- When a student or staff opens Jadwal harian on today, then "Sedang
  berlangsung" and "Berikutnya" are at the top, each with the name, the
  hours and the place. Several at the same time are all named.
- When nothing is going on, then "Sedang berlangsung" is left out. When
  nothing is left today, then "Berikutnya" is left out.
- When another day is opened, then neither box is shown.
- The activities of the day are listed under Pagi (before 11.00), Siang
  (before 15.00), and Sore dan malam. Those that are over are dimmed, the
  one going on is marked, and each also says its status in words.
- Each activity carries its Kategori as a coloured label with the word in
  it, so nobody has to rely on the colour. The eight Kategori each have
  their own colour, the same in both looks.
- When someone presses "Mingguan", then the seven days of that week are
  shown side by side, today marked, each activity with its first hour and
  name in the colour of its Kategori. On a phone the days are under each
  other.
- When someone presses a day in Mingguan, then Harian opens on that day.
- When a student opens either look, then only the activities they take
  part in are there, for this week, as today.
- When staff press ‹ or › in Mingguan, then the week before or after
  opens. "Harian" returns to the day they came from.
- When staff open Harian, then everything they have today is still there:
  Penanggung jawab, Peserta, Hadir and Kehadiran, "Rincian", "Ubah",
  "Tiada kegiatan", and "Penghitungan kehadiran" under the list.
- When staff have attendance marks that are not saved and press
  "Mingguan", then they are asked first, as when they change the day.
- When a day has no activity, then it says so, in both looks.

## Not included

- The CSV upload of the schedule, which has its own spec.
- Kegiatan rutin, Kegiatan non rutin and Komandan lantai.
- "Hari ini" and "Akan datang" of an account that holds Mahasiswa beside
  another role.
- Notes such as "Batas hadir", which Medali does not keep, and a version
  to print.

## Decided

1. "Sedang berlangsung" does not move along by itself. It is worked out
   when the page is opened, and "Berikutnya" says the hour, not "20 menit
   lagi", so it is never wrong.
2. Harian opens first, for everyone.

## Steps

1. [ ] Give each Kategori a colour and show it as a label in Harian.
2. [ ] Show the day by Pagi, Siang, Sore dan malam for staff, with all
       they have today.
3. [ ] Show the same look to students on Presensi.
4. [ ] Add "Sedang berlangsung" and "Berikutnya" for both.
5. [ ] Add Mingguan for staff, with ‹ and ›.
6. [ ] Add Mingguan for students.
