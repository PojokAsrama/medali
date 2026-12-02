# Apel report on Presensi lantai

Depends on: Telat, Haid and Mandi wajib on Presensi lantai
Group: Asrama

## What we want

After filling a floor, the commander gets a report text ready to send to
the WhatsApp group: Jumlah, Kurang, Hadir and Keterangan. Kordum, Kabid
Sisfo and Pengelola Asrama also get a combined report of every floor, per
dorm or for the whole asrama.

## Who it is for

- Per floor: floor commanders, BAM - Kordum, BAM - Kabid Sisfo,
  Pengelola Asrama and BAM - BPHK, for the floors they may fill.
- Laporan akumulasi: BAM - Kordum for their dorm, BAM - Kabid Sisfo and
  Pengelola Asrama for both dorms.

## What should happen

- When one of them opens Presensi lantai, then the floor shows three
  numbers on top, Jumlah · Hadir · Kurang, and a button "Laporan".
- When "Laporan" is pressed, then a text opens in the same format as the
  BAM report: the title "Laporan (nama kegiatan)", the day, date and
  time in WIB, "Izin lapor, saya (nama), Komandan Lantai (lantai)", then
  Jumlah, Kurang, Hadir and Keterangan: a numbered list of who is
  missing and why (Sakit, Izin or Tidak hadir), or "nihil".
- When Kordum makes the report, then they are written as "Koordinator
  Umum Cipta Bakti" or "Koordinator Umum Dana Rakca", for the floor
  chosen.
- When the text shows, then it can be edited before "Salin" or "Kirim ke
  WhatsApp". WhatsApp opens with no recipient chosen.
- When Haid or Mandi wajib is in the report, then it is written "Izin",
  whoever makes it.
- When Telat is in the report, then it counts as Hadir, with its own line
  "Telat (n)".
- When Kordum presses "Laporan akumulasi", then the text has one line per
  floor of their dorm and a total. For Kabid Sisfo and Pengelola Asrama
  it has both dorms and a total for the asrama.
- When the floor is not filled yet, then the button reads "Belum diisi"
  and makes no text.
- When this is used on a phone, then the text and buttons fit with no
  sideways scroll.

## Not included

- Sending to a WhatsApp group by itself.
- Keeping the report text.
- A choice of report kind: the title follows the activity opened.

## Decided

1. No choice of report kind; the title follows the activity opened.
2. Laporan akumulasi: Kordum for their dorm, Kabid Sisfo and Pengelola
   Asrama for both. BAM - BPHK gets the floor report only.
3. The text follows the BAM report format exactly.
4. Kordum is written "Koordinator Umum (asrama)".

## Steps

- [ ] 1. The numbers Jumlah · Hadir · Kurang on Presensi lantai.
- [ ] 2. Laporan per floor, with Salin and Kirim ke WhatsApp.
- [ ] 3. Laporan akumulasi per dorm and for the asrama.
