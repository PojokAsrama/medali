import type { Religion } from "@/religions";
import type {
  DayPart,
  MessageDorm,
  MessageLink,
  ReligionPlace,
  TimeKind,
} from "./day-change";

/*
 * Reads the schedule message staff send on WhatsApp. What it does not
 * understand is given back as a fault with the reason; nothing is guessed.
 */

export const MESSAGE_MAX_LENGTH = 10_000;

/** A part of the message that could not be read. */
export interface MessageFault {
  /** The line of the message, the first is 1; 0 for the whole message. */
  line: number;
  text: string;
  reason: string;
}

export interface MessageBlock extends DayPart {
  line: number;
  /** The name of the activity, without its dorm. */
  name: string;
}

export interface ReadMessage {
  day: string | null;
  blocks: MessageBlock[];
  faults: MessageFault[];
}

const MONTHS = [
  "januari",
  "februari",
  "maret",
  "april",
  "mei",
  "juni",
  "juli",
  "agustus",
  "september",
  "oktober",
  "november",
  "desember",
];

const WEEKDAYS = [
  "minggu",
  "senin",
  "selasa",
  "rabu",
  "kamis",
  "jumat",
  "sabtu",
];

const DORM_NAMES: Record<string, MessageDorm> = {
  "cipta bakti": "cipta_bakti",
  "dana rakca": "dana_rakca",
};

const RELIGION_NAMES: Record<string, Religion> = {
  islam: "islam",
  protestan: "protestant",
  kristen: "protestant",
  katolik: "catholic",
  katholik: "catholic",
  hindu: "hindu",
  buddha: "buddhist",
  budha: "buddhist",
  konghucu: "confucian",
  khonghucu: "confucian",
};

const DATE_LINE = /^([a-z']+),?\s+(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i;
const HOUR = "(\\d{1,2})[.:](\\d{2})(?:\\s*WIB)?";
const TIME_LINE = new RegExp(`^⏰\\s*:?\\s*${HOUR}\\s*(?:\\((.*)\\))?$`, "i");
const DEADLINE_LINE = new RegExp(`^deadline\\s+submit\\s*:?\\s*${HOUR}$`, "i");
const PLACE_LINE = /^📍\s*:?\s*(.*)$/u;
const CLOTHES_LINE = /^👕\s*:?\s*(.*)$/u;
const RELIGION_LINE = /^>\s*([^:]+):\s*(.+)$/;
const URL_PART = /https?:\/\/\S+/;

/** A line without the emoji marks and WhatsApp marks around it. */
function cleaned(line: string): string {
  let text = line.replaceAll("\uFE0F", "").trim();
  // Only a pair is a mark: an address may end in one of these.
  while (text.length > 2 && /^([*_`~]).*\1$/.test(text)) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

function isNoise(line: string): boolean {
  if (line === "" || line.startsWith("©")) return true;
  if (/^[_\-–—=]+$/.test(line)) return true;
  return line.startsWith("[") && line.endsWith("]");
}

/** The hour and minute, or null when there is no such time. */
function timeOf(hour: string, minute: string): string | null {
  if (Number(hour) > 23 || Number(minute) > 59) return null;
  return `${hour.padStart(2, "0")}:${minute}`;
}

function timeKindOf(words: string | undefined): TimeKind | null {
  if (words === undefined) return "start";
  const said = words.trim().toLowerCase();
  if (said === "batas keterlambatan") return "late_limit";
  if (said === "batas turun") return "come_down_limit";
  return said === "mulai" || said.startsWith("mulai ") ? "start" : null;
}

type DayAnswer = { day: string } | { reason: string };

function dayOf(match: RegExpMatchArray): DayAnswer {
  const [, weekday = "", date = "", monthName = "", year = ""] = match;
  const month = MONTHS.indexOf(monthName.toLowerCase()) + 1;
  const written = `${year}-${String(month).padStart(2, "0")}-${date.padStart(2, "0")}`;
  const moment = new Date(`${written}T00:00:00Z`);
  const isReal =
    month > 0 &&
    !Number.isNaN(moment.getTime()) &&
    moment.toISOString().startsWith(written);
  if (!isReal) return { reason: "Tanggal ini tidak ada." };
  const said = weekday.toLowerCase().replaceAll("'", "");
  if (WEEKDAYS[moment.getUTCDay()] !== said) {
    return { reason: "Nama hari tidak cocok dengan tanggalnya." };
  }
  return { day: written };
}

/** A block title: a line in bold, or one written in capitals. */
function isTitle(raw: string, line: string): boolean {
  if (/^[⏰📍👕>]/u.test(line) || URL_PART.test(line)) return false;
  if (/^deadline/i.test(line)) return false;
  const isBold = /^\*.+\*$/.test(raw.trim());
  const isCapitals =
    /^[A-Z]/.test(line) &&
    line.replace(/\(.*\)/, "") === line.replace(/\(.*\)/, "").toUpperCase();
  return isBold || isCapitals;
}

/** "SHOLAT ISYA" as "Sholat Isya"; a name in mixed case stays. */
function shownName(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .toLowerCase()
    .replace(
      /(^|[\s/-])([a-z])/g,
      (_, gap, letter) => gap + letter.toUpperCase(),
    );
}

function emptyBlock(line: number, name: string): MessageBlock {
  return {
    line,
    name,
    dorm: null,
    time: "",
    timeKind: "start",
    place: "",
    religionPlaces: [],
    clothes: "",
    links: [],
    deadline: null,
  };
}

type Titled = { block: MessageBlock } | { reason: string };

function blockOf(line: number, title: string): Titled {
  const dorm = /\(([^()]*)\)\s*$/.exec(title);
  const name = shownName(title.slice(0, dorm?.index ?? title.length).trim());
  const block = emptyBlock(line, name);
  if (dorm) {
    const named = DORM_NAMES[(dorm[1] ?? "").trim().toLowerCase()];
    if (named === undefined) {
      return { reason: "Asrama hanya (Cipta Bakti) atau (Dana Rakca)." };
    }
    block.dorm = named;
  }
  if (name.length < 3 || name.length > 100) {
    return { reason: "Nama kegiatan harus 3 sampai 100 huruf." };
  }
  return { block };
}

function linkOf(text: string): { link: MessageLink | null; rest: string } {
  const found = URL_PART.exec(text);
  if (!found) return { link: null, rest: text };
  const around = `${text.slice(0, found.index)} ${text.slice(found.index + found[0].length)}`;
  const label = around.replace(/[\s:]+$/, "").trim();
  return { link: { label, url: found[0] }, rest: "" };
}

function religionPlaceOf(names: string, place: string): ReligionPlace | null {
  const religions: Religion[] = [];
  for (const name of names.split(/[-/&,]|\sdan\s/i)) {
    const religion = RELIGION_NAMES[name.trim().toLowerCase()];
    if (religion === undefined) return null;
    religions.push(religion);
  }
  return { religions, place: place.trim() };
}

const TWICE = "Baris seperti ini sudah ada di kegiatan ini.";

/** Puts one line into its block; gives the reason when it cannot. */
function readLine(block: MessageBlock, line: string): string | null {
  const time = TIME_LINE.exec(line);
  if (time) {
    if (block.time !== "") return TWICE;
    const hour = timeOf(time[1] ?? "", time[2] ?? "");
    const kind = timeKindOf(time[3]);
    if (hour === null) return "Jam ini tidak ada.";
    if (kind === null) {
      return "Keterangan jam hanya Batas Keterlambatan, Batas Turun, atau Mulai.";
    }
    block.time = hour;
    block.timeKind = kind;
    return null;
  }
  if (line.startsWith("⏰")) return "Tulis jam seperti 04.20 WIB.";
  const deadline = DEADLINE_LINE.exec(line);
  if (deadline) {
    const hour = timeOf(deadline[1] ?? "", deadline[2] ?? "");
    if (hour === null) return "Jam ini tidak ada.";
    if (block.deadline !== null) return TWICE;
    block.deadline = hour;
    return null;
  }
  const place = PLACE_LINE.exec(line);
  if (place) {
    const { link, rest } = linkOf(place[1] ?? "");
    if (block.place !== "") return TWICE;
    block.place = rest.trim();
    if (link) block.links.push(link);
    return null;
  }
  const clothes = CLOTHES_LINE.exec(line);
  if (clothes) {
    if (block.clothes !== "") return TWICE;
    block.clothes = (clothes[1] ?? "").trim();
    return null;
  }
  const religion = RELIGION_LINE.exec(line);
  if (religion) {
    const read = religionPlaceOf(religion[1] ?? "", religion[2] ?? "");
    if (read === null) return "Nama agama tidak dikenali.";
    block.religionPlaces.push(read);
    return null;
  }
  const { link } = linkOf(line);
  if (link) {
    block.links.push(link);
    return null;
  }
  return "Baris ini tidak dikenali.";
}

/** What a whole block or message still lacks. */
function lacking(read: ReadMessage): MessageFault[] {
  const faults: MessageFault[] = [];
  const whole = (reason: string) => ({ line: 0, text: "", reason });
  if (read.day === null) {
    faults.push(whole("Tanggal belum ada, misalnya Senin, 28 Desember 2026."));
  }
  if (read.blocks.length === 0) faults.push(whole("Belum ada kegiatan."));
  const seen = new Set<string>();
  for (const { line, name, dorm, time } of read.blocks) {
    const key = `${name.toLowerCase()}|${dorm}`;
    if (time === "") {
      faults.push({ line, text: name, reason: "Jam belum ditulis." });
    }
    if (seen.has(key)) {
      faults.push({
        line,
        text: name,
        reason: "Kegiatan ini ditulis dua kali.",
      });
    }
    seen.add(key);
  }
  return faults;
}

export function readScheduleMessage(message: string): ReadMessage {
  const read: ReadMessage = { day: null, blocks: [], faults: [] };
  if (message.length > MESSAGE_MAX_LENGTH) {
    const reason = "Teks terlalu panjang.";
    return { ...read, faults: [{ line: 0, text: "", reason }] };
  }
  let block: MessageBlock | null = null;
  // Lines under a title that was refused are not reported one by one.
  let isSkipping = false;
  for (const [index, raw] of message.split(/\r?\n/).entries()) {
    const line = cleaned(raw);
    const fault = (reason: string) =>
      read.faults.push({ line: index + 1, text: raw.trim(), reason });
    if (isNoise(line)) continue;
    const date = DATE_LINE.exec(line);
    if (date && block === null && read.day === null) {
      const answer = dayOf(date);
      if ("day" in answer) read.day = answer.day;
      else fault(answer.reason);
    } else if (isTitle(raw, line)) {
      const titled = blockOf(index + 1, line);
      isSkipping = "reason" in titled;
      block = "block" in titled ? titled.block : null;
      if ("reason" in titled) fault(titled.reason);
      else read.blocks.push(titled.block);
    } else if (block) {
      const reason = readLine(block, line);
      if (reason !== null) fault(reason);
    } else if (!isSkipping) {
      fault("Baris ini tidak berada di bawah nama kegiatan.");
    }
  }
  read.faults.push(...lacking(read));
  return read;
}
