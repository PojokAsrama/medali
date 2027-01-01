import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { readNotificationKeys } from "@/settings";
import type { FormState } from "@/ui/form-message";
import { forgetPhones, type StoredPhone } from "./phones";
import { type PushMessage, pushSender, type SendResult } from "./push-sender";
import { SCHEDULED_KINDS } from "./scheduled-kinds";

const KEEP_SECONDS = 10 * 60;

const PLAIN_SAMPLE: PushMessage = {
  title: "Contoh notifikasi",
  body: "Notifikasi MEDALI sudah menyala di HP ini.",
  path: "/buka/kegiatan",
};

/**
 * What the sample shows: the first kind that has something to say to the
 * person now, or else that the notifications are on.
 */
export async function sampleFor(
  db: Database,
  account: Pick<Account, "id" | "studentId">,
  now: Date,
): Promise<PushMessage> {
  const receiver = { accountId: account.id, studentId: account.studentId };
  for (const { messagesFor } of SCHEDULED_KINDS) {
    const messages = await messagesFor(db, [receiver], campusDay(now));
    const message = messages.get(account.id);
    if (message) return { ...message, title: `Contoh: ${message.title}` };
  }
  return PLAIN_SAMPLE;
}

const ANSWERS: Record<SendResult, FormState> = {
  sent: {
    error: null,
    done: "Contoh dikirim. Biasanya muncul dalam beberapa detik.",
  },
  gone: {
    error: "HP ini tidak terdaftar lagi. Tekan Nyalakan sekali lagi.",
    done: null,
  },
  busy: {
    error: "Contoh belum terkirim. Coba Kirim contoh sebentar lagi.",
    done: null,
  },
  refused: {
    error:
      "Contoh ditolak layanan notifikasi. Tekan Matikan, lalu Nyalakan lagi.",
    done: null,
  },
};

/** Sends the sample to a phone, and says how it went. */
export async function sendSample(
  db: Database,
  account: Pick<Account, "id" | "studentId">,
  phone: StoredPhone | null,
): Promise<FormState> {
  const keys = readNotificationKeys();
  if (keys === null) {
    return { error: "Notifikasi belum diatur.", done: null };
  }
  if (phone === null) return ANSWERS.gone;
  const message = await sampleFor(db, account, new Date());
  const result = await pushSender(keys)(phone, message, KEEP_SECONDS);
  if (result === "gone") await forgetPhones(db, [phone.id]);
  return ANSWERS[result];
}
