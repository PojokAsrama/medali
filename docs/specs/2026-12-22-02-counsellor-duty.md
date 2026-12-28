# Konselor on duty on Konseling

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

Konseling gets the tab "Pengaturan", where Kepala Unit sets which
Konselor are on duty and on which weekdays. Konselor see the same list,
without changing it. The list is the base for later work, such as
sharing out the requests; this spec only keeps and shows it.

## Who it is for

- Kepala Unit: sets the list.
- Konselor: reads it.

## What should happen

- When Kepala Unit opens Konseling, then they see the tabs "Evaluasi" and
  "Pengaturan".
- When they open "Pengaturan", then they see "Konselor yang bertugas":
  every account with the role Konselor, by name, each with the days
  Senin to Jumat ticked or not, and "Diubah" with who and when, or "-".
- When they tick or untick days of a Konselor and press "Simpan", then
  the days are kept, "Diubah" shows them and now, and the message says
  "Jadwal bertugas <nama> disimpan."
- When no day is ticked, then the Konselor shows "Tidak bertugas".
- When a colleague saved the same Konselor first, then the save is
  refused, the message says so, and the row shows the latest days.
- When an account loses the role Konselor, then it leaves the list; when
  it gets the role again, its days come back.
- When there is no Konselor at all, then the list says so in one line.
- When Konselor opens "Pengaturan", then they see the same list with no
  tick box and no "Simpan".
- When any other role, or Konselor, sends a hand-made save, then the
  server refuses it. Confirmed by a check.
- When opened on a phone, then each Konselor is a card with the days
  under the name.

## Not included

- Hours of duty: the hours stay those of the registration form.
- Using the list anywhere else, such as for requests or schedules.
- A log of past changes: only the last change is shown.

## Open questions

None.

## Steps

- [x] 1. The days on duty of each Konselor are stored, with sample data,
  and the rights to set and to read them are added for Kepala Unit and
  Konselor.
- [x] 2. The tab "Pengaturan" with "Konselor yang bertugas" to read, for
  Kepala Unit and Konselor.
- [x] 3. Ticking the days and "Simpan" for Kepala Unit, with the refusal
  when a colleague saved first.
