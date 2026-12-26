# Menu ringkas mahasiswa

Depends on: nothing
Group: Asrama

## What we want

A student sees a short menu of five groups, so the app is not confusing
while attendance is still taken on the BAM web: Data pelanggaran,
Presensi, Perizinan, Kesehatan and Lain-lain. What students do not need
yet is paused, not removed: one switch in the list of roles turns it all
back to how it is today.

## Who it is for

- Mahasiswa only. An account that holds Mahasiswa beside another role
  keeps today's menu. Every other role is unchanged.

## What should happen

- When the switch is on, then the menu of a student who lives in the
  dorm is: Data pelanggaran (Pelanggaran asrama), Presensi (Kegiatan
  asrama), Perizinan (Perizinan asrama), Kesehatan (Konseling), and
  under the heading Lain-lain: Profil saya, Kegiatan karakter,
  Penilaian SIKU and Pembersihan asrama.
- A student who does not live in the dorm sees only Kesehatan and
  Lain-lain with Profil saya, Kegiatan karakter and Penilaian SIKU.
- On those dorm pages the tab bar is gone and the page carries the name
  of its menu item, such as "Presensi".
- Presensi shows "Jadwal harian": one button per day from Senin to
  Minggu of this week, today chosen, and under it every dorm activity of
  that day the student takes part in, earliest first, with its hours,
  its name, and its place and who leads it.
- Paused for a student: the attendance numbers, Riwayat and asking a
  clarification on Kegiatan asrama, the warning about rejected
  clarifications, the floor attendance form, and the posters of
  Pengumuman on Profil saya. The server refuses them too, not only the
  screen. Confirmed by a check.
- Kegiatan karakter, with its own attendance and clarification, stays as
  it is.
- When the switch is off, then the menu, the pages and what a student
  may do are exactly as before. Confirmed by a check.
- The student still lands on Profil saya after sign-in.

## Not included

- Any change for other roles.
- Notes such as "Batas hadir" in Jadwal harian: Medali does not keep them.
- Removing any code or data.
