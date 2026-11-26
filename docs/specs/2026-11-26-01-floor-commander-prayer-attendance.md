# Floor commander prayer attendance (trial)

Depends on: Dorm attendance
Group: Asrama

## What we want

A trial of attendance for sholat Dhuhur, held by floor commanders instead
of BAM. A one-off dorm activity can be marked "Presensi oleh komandan
lantai". For such an activity, the residents of the floor commander rooms
tick who is Hadir on their own floor, and the result counts at once.

## Who it is for

- Floor commanders: the residents of rooms 212, 312, 413, 512, 612, 712,
  812 in Cipta Bakti and 235, 334, 434, 534, 634, 734, 835 in Dana Rakca.
- Pengelola Asrama and BAM - BPHK, who make the activity.
- Staff and residents, who see the result as they do now.

## What should happen

- When Pengelola Asrama or BAM - BPHK fills "Tambah kegiatan non rutin",
  then the form has a box "Presensi oleh komandan lantai". A saved
  activity with the box shows the label "Presensi komandan lantai" in
  Jadwal harian.
- When a floor commander opens Kegiatan asrama on the activity's date,
  after it starts, then they see "Presensi lantai (n)". It lists the
  Muslim residents of their own floor in their own dorm, with name, NIM,
  room and a "Hadir" box.
- When they press "Simpan", then the ticks count at once, with no
  "Umumkan". Those ticked are Hadir and the rest Tidak hadir. They may
  change it again on the same day.
- When the activity has not started, then the panel says it opens once
  the activity starts. Before or after its date, nothing can be changed.
- When a resident of another room, or any BAM role, sends a hand-made
  attendance for this activity, then the server refuses it. A commander
  sending one for another floor or another dorm is refused too.
  Confirmed by a check.
- When BAM opens "Penghitungan kehadiran" on this activity, then it says
  "Presensi diisi oleh komandan lantai" and offers nothing to tick.
- When staff open Jadwal harian or Rincian, then they see Hadir,
  Kehadiran and who was absent, as for other activities. A floor not
  filled yet counts for no one.
- When a resident opens Riwayat, then this activity shows Hadir or Tidak
  hadir once their floor is filled and the activity is over.
- When two people from the same commander room save the same floor at
  once, then the second is refused with "Presensi sudah diubah orang
  lain. Muat ulang." Confirmed by a check.
- When a commander uses it on a phone, then each resident is one row
  with no sideways scroll.

## Not included

- Repeating (rutin) activities with commander attendance.
- Changing the list of commander rooms on screen. It is fixed for this
  trial.
- Leave and clarification for this activity.
- Kowad, Pelatih and Kaping rooms. They hold no students in the app.

## Decided

1. Gender follows the dorm: Cipta Bakti is putri, Dana Rakca is putra.
   A floor is the first digit of the room number (lantai 8 = 8xx).
2. Participants are the Muslim residents of Dana Rakca and Cipta Bakti,
   whatever the activity's Peserta says.
3. Every resident of a commander room is a commander for their floor.
4. Each floor's save is kept with who saved it and when. Every change
   after the first save is logged, like an announcement.

Decided while building, because the spec did not say:

5. A commander is on their own floor's list and ticks themselves like
   any other resident there.
6. "Presensi lantai" shows above Hari ini on Kegiatan asrama, one for
   each of today's activities with the box. A floor not filled yet
   starts with nobody ticked.
7. Where staff see who announced the count, it names the commander who
   saved a floor last.
8. The box cannot be ticked on an activity BAM has already started to
   count, a draft too, and cannot be unticked once a commander saved a
   floor of it. Otherwise BAM's marks and the floors would mix.

## Steps

- [x] 1. Dorm activities get the "Presensi oleh komandan lantai" box on
  the non rutin form, and the label in Jadwal harian.
- [x] 2. The fixed list of commander rooms and the right to fill floor
  attendance are added, with their checks.
- [x] 3. Commanders see "Presensi lantai", tick Hadir and save.
- [x] 4. BAM's count is closed for this activity. Staff and residents
  see the result.
- [x] 5. Sample data: the commander rooms in Dana Rakca and Cipta Bakti
  have residents, and today there is a Sholat Dhuhur activity with the
  box ticked.
