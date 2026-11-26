# Dorm activity audience: two dorms, religion and study program

Depends on: Dorm activities, Floor commander prayer attendance (trial)
Group: Asrama

## What we want

The Peserta of a dorm activity can be set more finely: a new choice
"Asrama Dana Rakca dan Cipta Bakti", and "Agama peserta" and "Prodi
peserta", each one or several. The participants of an activity are the
residents who match all three. An activity with "Presensi oleh komandan
lantai" is no longer Muslim by itself; it follows "Agama peserta". The
box "Presensi oleh komandan lantai" is offered for repeating activities
too, so a daily prayer is made once. BAM - Kabid Sisfo can also
remove an activity together with its whole history, to clear trial
activities.

## Who it is for

- Set the audience: Pengelola Asrama, BAM - BPHK and BAM - Kabid Sisfo.
- Remove an activity with its history: BAM - Kabid Sisfo only.
- Everyone who sees, fills or is counted in dorm attendance.

## What should happen

- When the form opens, then Peserta offers "Asrama Dana Rakca dan Cipta
  Bakti" after the single dorms.
- When the form opens, for repeating and one-off activities alike, then
  it has "Agama peserta": "Semua agama" (the start), or one or several
  ticked of Islam, Kristen Protestan, Katolik, Hindu, Buddha and
  Konghucu; at least one is ticked when not "Semua agama".
- When the form opens, then it has "Prodi peserta": "Semua prodi" (the
  start), or one or several study programs ticked from those that exist.
- When an activity is saved, then it applies only to residents who match
  its Peserta, its religions and its study programs: in the resident's
  Hari ini and Akan datang, the Peserta count, BAM's Penghitungan
  kehadiran, Presensi lantai, Riwayat, the attendance percentage and
  Dashboard asrama.
- When Jadwal harian shows it, then Peserta reads briefly, for example
  "Asrama Dana Rakca dan Cipta Bakti · Islam (69)" or "Semua penghuni ·
  D3 Pajak (40)". Rincian names every choice.
- When an activity has "Presensi oleh komandan lantai", then it stays
  for Dana Rakca and Cipta Bakti only, and its religions and study
  programs follow the form.
- When this change arrives, then existing activities are "Semua agama"
  and "Semua prodi", except those with "Presensi oleh komandan lantai",
  which are "Islam", so nothing already counted changes.
- When a resident has no religion recorded, then they take part only in
  "Semua agama" activities.
- When Ketua Program Studi looks, then they still see only their own
  study program's students.
- When a form is sent by hand with a religion or study program that does
  not exist, then the server refuses it. Confirmed by a check.
- When a repeating activity has "Presensi oleh komandan lantai", then
  each date it takes place is filled by that date's floor commanders and
  by Kabid Sisfo, Pengelola Asrama and BAM - BPHK, as a one-off one is.
  Ticking or unticking the box takes effect from today, like any change;
  dates before today keep how they were counted.
- When the box is ticked on a repeating activity that BAM has already
  counted today, or unticked when a floor was already filled today, then
  it is refused with the same messages as for a one-off activity.
- When Kabid Sisfo opens "Ubah" on an activity, then the form offers
  "Hapus beserta riwayat". After a question that names the activity and
  how many counted dates go with it ("Hapus (nama) beserta (n) hari
  presensinya? Tidak dapat dikembalikan."), the activity leaves every
  date, past ones too, with all its counts, floor saves and their log.
  Residents' Riwayat, the attendance percentage and Dashboard asrama no
  longer count it.
- When an activity still has a clarification waiting for a decision,
  then "Hapus beserta riwayat" is refused with a message.
- When an activity is removed with its history, then who removed it,
  when, its name and how many counted dates went with it are kept in a
  log that cannot be changed. The counts themselves are not kept.
- When any other role sends "Hapus beserta riwayat" by hand, then the
  server refuses it. Confirmed by a check.
- When the form is used on a phone, then the religion and study program
  ticks fit the screen with no sideways scroll.

## Not included

- Any other free combination of dorms.

## Steps

- [x] 1. Peserta gets "Asrama Dana Rakca dan Cipta Bakti".
- [x] 2. Activities keep their religions and study programs, with their
  checks; existing ones are all religions and programs, and those with
  "Presensi oleh komandan lantai" are Islam.
- [x] 3. The form shows "Agama peserta" and "Prodi peserta".
- [x] 4. Every place that counts participants uses all three, with its
  checks.
- [x] 5. Activities with "Presensi oleh komandan lantai" follow "Agama
  peserta" instead of Muslim by itself.
- [x] 6. Repeating activities can have "Presensi oleh komandan lantai",
  from today on, with its checks.
- [ ] 7. Kabid Sisfo removes an activity with its history, with its
  checks.
