import { describe, expect, it } from "vitest";
import { readScheduleMessage } from "./schedule-message-read";

const MESSAGE = `*[JADWAL KEGIATAN ASRAMA]*
*Senin, 28 Desember 2026*

*IBADAH PAGI*
⏰ : 04.20 WIB (batas keterlambatan)
📍:
> Islam : Masjid Contoh (Presensi di lapangan)
> Protestan : Ruang Satu
> Hindu-Buddha : Ruang Dua
👕 : Polo/Pakaian Ibadah

*PEMBERSIHAN UMUM*
⏰ : 05.05 WIB (Mulai Pembersihan)
📍: Link pembagian sektor: https://contoh.example/sektor
\`DEADLINE SUBMIT : 06.00 WIB\`

*MAKAN PAGI (Cipta Bakti)*
⏰ : 06.05 WIB (Batas Keterlambatan)
📍: Ruang Makan
👕 : Seragam

*MAKAN PAGI (Dana Rakca)*
⏰️ : 06.50 (Batas Turun)
📍: Ruang Makan

*APEL MALAM*
⏰ : 21.20 WIB
📍: Lapangan Apel
👕 : Polo
_____________________________
© *BAM*
`;

describe("readScheduleMessage", () => {
  const read = readScheduleMessage(MESSAGE);
  const [worship, cleaning, early, late, roll] = read.blocks;

  it("reads the date and every block with no fault", () => {
    expect(read.faults).toEqual([]);
    expect(read.day).toBe("2026-12-28");
    expect(read.blocks.map((each) => each.name)).toEqual([
      "Ibadah Pagi",
      "Pembersihan Umum",
      "Makan Pagi",
      "Makan Pagi",
      "Apel Malam",
    ]);
  });

  it("reads the places per religion", () => {
    expect(worship).toMatchObject({
      time: "04:20",
      timeKind: "late_limit",
      place: "",
      clothes: "Polo/Pakaian Ibadah",
      religionPlaces: [
        {
          religions: ["islam"],
          place: "Masjid Contoh (Presensi di lapangan)",
        },
        { religions: ["protestant"], place: "Ruang Satu" },
        { religions: ["hindu", "buddhist"], place: "Ruang Dua" },
      ],
    });
  });

  it("reads a link and its deadline", () => {
    expect(cleaning).toMatchObject({
      timeKind: "start",
      place: "",
      links: [
        {
          label: "Link pembagian sektor",
          url: "https://contoh.example/sektor",
        },
      ],
      deadline: "06:00",
    });
  });

  it("reads the dorm, the kind of time and a time without WIB", () => {
    expect(early).toMatchObject({ dorm: "cipta_bakti", time: "06:05" });
    expect(late).toMatchObject({
      dorm: "dana_rakca",
      time: "06:50",
      timeKind: "come_down_limit",
    });
    expect(roll).toMatchObject({ dorm: null, timeKind: "start" });
  });

  it.each([
    ["⏰ : jam lima", "Tulis jam seperti 04.20 WIB."],
    ["⏰ : 25.00 WIB", "Jam ini tidak ada."],
    ["⏰ : 05.00 WIB (kira-kira)", /Keterangan jam/],
    ["> Lainnya : Aula", "Nama agama tidak dikenali."],
    ["bawa alat masing-masing", "Baris ini tidak dikenali."],
  ])("refuses %s with a reason", (line, reason) => {
    const { faults } = readScheduleMessage(
      `Senin, 28 Desember 2026\n*APEL*\n${line}`,
    );
    expect(faults[0]).toMatchObject({ line: 3, text: line });
    expect(faults[0]?.reason).toMatch(reason);
  });

  it("refuses a wrong day name, a block without time and an unknown dorm", () => {
    expect(
      readScheduleMessage("Selasa, 28 Desember 2026\n*APEL*\n⏰ : 05.00")
        .faults[0]?.reason,
    ).toBe("Nama hari tidak cocok dengan tanggalnya.");
    expect(
      readScheduleMessage("Senin, 28 Desember 2026\n*APEL*").faults[0]?.reason,
    ).toBe("Jam belum ditulis.");
    expect(
      readScheduleMessage(
        "Senin, 28 Desember 2026\n*APEL (Aula)*\n⏰ : 05.00\n*SENAM*\n⏰ : 06.00",
      ).faults,
    ).toHaveLength(1);
  });

  it("asks for a date and a block", () => {
    expect(readScheduleMessage("").faults).toHaveLength(2);
  });
});
