import {
  WHATSAPP_DIGITS_MAX,
  WHATSAPP_DIGITS_MIN,
} from "@/mental-health/schedule-ids";
import type { Parsed } from "@/parsed";
import { FILL_WHATSAPP, WHATSAPP_NOT_VALID } from "./schedule-words";

/**
 * The number with 08 or +62 in front written as 62, or null for another
 * start. A 0 written after 62, as in "+62 0812…", is dropped: WhatsApp
 * knows the number only without it.
 */
function withCountryCode(joined: string): string | null {
  const plain = joined.startsWith("+62") ? joined.slice(1) : joined;
  if (plain.startsWith("08")) return `62${plain.slice(1)}`;
  if (plain.startsWith("620")) return `62${plain.slice(3)}`;
  if (plain.startsWith("62")) return plain;
  return null;
}

function hasDigitsOnly(number: string): boolean {
  return /^[0-9]+$/.test(number);
}

function hasLengthKept(number: string): boolean {
  return (
    number.length >= WHATSAPP_DIGITS_MIN && number.length <= WHATSAPP_DIGITS_MAX
  );
}

/**
 * "Nomor WhatsApp": written from 08, +62 or 62, with spaces or dashes
 * between the digits if wanted, and kept as digits only from 62.
 */
export function checkWhatsappNumber(sent: unknown): Parsed<string> {
  const trimmed = typeof sent === "string" ? sent.trim() : "";
  if (trimmed === "") return { ok: false, error: FILL_WHATSAPP };
  const number = withCountryCode(trimmed.replace(/[\s-]/g, ""));
  if (number === null || !hasDigitsOnly(number) || !hasLengthKept(number)) {
    return { ok: false, error: WHATSAPP_NOT_VALID };
  }
  return { ok: true, value: number };
}

/** The address that opens WhatsApp on an empty chat with a kept number. */
export function whatsappChat(number: string): string {
  return `https://wa.me/${number}`;
}
