# Daily officers of Konsumsi

## What we want

Konsumsi schedules residents, date by date, to fill the attendance of the
meals, as the BAM's own web does. An officer can fill only on the date of
duty.

## Who it is for

- BAM - Konsumsi, BAM - Kabid Sisfo and Pengelola Asrama manage the staff
  and the duties, and fill when there is no officer.
- Officers are residents on the duty list, of any religion. They need no
  BAM role.

## What should happen

- When an activity has Kategori "Makan" and "Presensi oleh komandan
  lantai", then Konsumsi fills it, not the floor commander. Any other
  activity stays as it is, also a meal whose Kategori is not changed yet.
- When the Kategori of an activity is changed, then the attendance already
  saved stays.
- When a manager opens "Petugas Konsumsi" on Kegiatan asrama, then they add
  and take off staff, schedule today or a later date, and "Salin hari
  sebelumnya".
- When an officer on duty today opens Kegiatan asrama, then they see "Anda
  petugas Konsumsi hari ini" and fill the meals on every switched-on floor
  of the dorm they live in.
- When a floor is not saved yet, then its form starts with everybody Hadir.
  It stays "Belum diisi", with no violation, until "Simpan".
- When the officer presses "Simpan semua lantai", then the open floor and
  every floor not saved yet are saved. A floor saved by someone else after
  the screen was opened is not written over, and is named.
- A meal offers no Haid or Mandi wajib, and an officer is told neither.
- When the day ends, the duty is changed, or the officer is taken off the
  staff, then saving is refused, also from a form already open.
- When anyone else, or for another dorm, a floor switched off or another
  activity, sends a save by hand, then it is refused. Confirmed by a check.
- Every change of staff and duty is kept with who and when.

## Not included

- Opening and closing hours of a meal, menus and portions, moving schedules
  from the BAM's own web, and uploads.

## Open questions

None.

## Steps

1. [x] Add Kategori "Makan" and who fills it.
2. [x] Keep the staff and the duties with their history, and "Petugas
   Konsumsi" for the managers.
3. [x] Let the officer on duty fill, and refuse everyone else.
4. [x] What the officer fills: Hadir at the start and "Simpan semua lantai".
