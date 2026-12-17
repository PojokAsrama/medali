# Worship attendance by BAM - Kerohanian

Depends on: Telat, Haid and Mandi wajib on Presensi lantai
Group: Asrama

## What we want

Attendance of activities of Kategori Ibadah that use "Presensi oleh
komandan lantai" is filled by BAM - Kerohanian, not by floor commanders.
Kerohanian is split into four groups, each filling only the residents of
its own religions: Islam; Kristen Protestan; Kristen Katolik; Hindu,
Buddha and Konghucu.

## Who it is for

- Fill: BAM - Kerohanian Islam, Kerohanian Kristen Protestan, Kerohanian
  Kristen Katolik and Kerohanian Hindu-Buddha. Pengelola Asrama and BAM -
  Kabid Sisfo as back-up.
- The owner, who gives the roles in Pengguna.
- Staff and residents, who see the result as today.

## What should happen

- When the owner opens Pengguna, then the four Kerohanian roles can be
  given. The old BAM - Kerohanian is now BAM - Kerohanian Islam. On the
  preview there is one sample account per group.
- When a Kerohanian group opens Penghitungan kehadiran on a worship
  activity with floor attendance, then it chooses a floor of either dorm
  and sees only the residents of its own religions. It marks Hadir, Telat
  or Tidak hadir and saves, as commanders do today.
- When Kerohanian Islam fills an activity with "Boleh Haid" or "Boleh
  Mandi wajib", then Haid and Mandi wajib can be chosen, with the same
  rules and monthly limit.
- When a group sends a hand-made save for a resident outside its
  religions, then the server refuses it. Confirmed by a check.
- When a floor commander, BAM - Kordum or BAM - BPHK opens a worship
  activity, then Presensi lantai offers nothing to fill, and a hand-made
  save is refused. Confirmed by a check. Non-worship activities with
  floor attendance work as today.
- When someone opens Rincian, Riwayat or Presensi lantai, then Haid and
  Mandi wajib show as they are only to Kerohanian Islam and those allowed
  today. Everyone else sees "Izin". Confirmed by a check.
- When this change arrives, then worship activities already filled by
  commanders keep their results. From that day on, Kerohanian fills them.
- When staff open Jadwal harian, then the label reads "Presensi
  Kerohanian" for worship activities.

## Not included

- Violations proposed from Presensi lantai (its own spec, which waits
  for this one).
- Worship activities without "Presensi oleh komandan lantai", which stay
  counted by BAM as today.
- Catatan Haid.

## Decided

1. Four roles: BAM - Kerohanian Islam, Kristen Protestan, Kristen
   Katolik and Hindu-Buddha (Konghucu included). The old BAM -
   Kerohanian becomes Kerohanian Islam. No extra setting.
2. Worship activities with "Presensi oleh komandan lantai" are filled by
   Kerohanian from the day this change arrives. Results already filled
   by commanders stay. Worship activities without the box stay counted
   by BAM as today.
3. Floor commanders, BAM - Kordum and BAM - BPHK no longer fill worship
   activities. They keep non-worship floor attendance. Pengelola Asrama
   and BAM - Kabid Sisfo may still fill worship activities as back-up.
4. On an activity for several religions, each group sees and fills only
   the residents of its own religions.

Decided while building, because the spec did not say:

5. The groups share one saved floor. When another group saves the same
   floor first, an open form answers "Presensi sudah diubah orang lain.
   Muat ulang." After a reload, each group's marks are all still there.
6. A floor says "Sudah diisi" only when everyone shown has a mark. When
   only some have one, it says "Sebagian sudah diisi".
7. A resident without a recorded religion, on an activity for Semua
   agama, is filled only by Pengelola Asrama or BAM - Kabid Sisfo.
8. A floor of a worship activity without anyone a group fills has no
   Simpan, so nothing is announced for the other groups.
9. On the activity form the box keeps its name, "Presensi oleh komandan
   lantai", with the hint that for Kategori Ibadah the attendance is
   filled by BAM - Kerohanian.
10. Besides the two Sholat, the sample data of today has worship for
    Hindu, Buddha and Konghucu, worship for Semua agama, and an Apel
    that floor commanders and BAM - Kordum can still fill.

## Steps

- [x] 1. The four Kerohanian roles, with sample accounts and their
  checks.
- [x] 2. Worship floor attendance is closed to commanders, Kordum and
  BPHK, with its checks.
- [x] 3. Kerohanian fills by floor, limited to its own religions, with
  its checks.
- [x] 4. Haid and Mandi wajib for Kerohanian Islam, with the reason shown
  only to those allowed.
- [x] 5. The label in Jadwal harian, and sample data with a worship
  activity to try.
