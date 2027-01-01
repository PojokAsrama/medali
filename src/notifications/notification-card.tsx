"use client";

import { useEffect, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { faultMessage } from "@/ui/save-not-sent";
import {
  readPhoneFacts,
  subscribePhone,
  unsubscribePhone,
} from "./browser-phone";
import {
  KIND_TITLES,
  NOTIFICATION_KINDS,
  type NotificationKind,
} from "./kind-ids";
import {
  sendSampleAction,
  setKindAction,
  turnOffAction,
  turnOnAction,
} from "./notification-actions";
import { type PhoneFacts, phoneStateOf } from "./phone-state";

const START: FormState = { error: null, done: null };

const NOT_ALLOWED: FormState = {
  error: "Izin notifikasi belum diberikan di HP ini.",
  done: null,
};

const NOT_REGISTERED: FormState = {
  error:
    "Browser ini tidak bisa mendaftar ke layanan notifikasi. Periksa koneksi internet, atau coba dengan Chrome.",
  done: null,
};

const NOTES = {
  install:
    "Di iPhone, notifikasi hanya bisa dari ikon MEDALI di Layar Utama. Tekan Bagikan, pilih Tambah ke Layar Utama, lalu buka MEDALI dari ikonnya.",
  unable:
    "Browser ini belum bisa menampilkan notifikasi. Buka MEDALI dengan Chrome di Android, atau iPhone dengan iOS 16.4 ke atas.",
  blocked:
    "Notifikasi MEDALI diblokir di HP ini. Buka Pengaturan HP, cari MEDALI atau browser Anda di bagian Notifikasi, izinkan, lalu muat ulang halaman ini.",
} as const;

/** "Notifikasi di HP ini" of Profil saya. */
export function NotificationCard({
  publicKey,
  isTurnedOn,
  kindsOff,
}: {
  publicKey: string;
  /** Whether the server sends to this phone for this account. */
  isTurnedOn: boolean;
  kindsOff: NotificationKind[];
}) {
  const [facts, setFacts] = useState<PhoneFacts | null>(null);
  const [answer, setAnswer] = useState(START);
  const [pending, startWork] = useTransition();

  useEffect(() => {
    readPhoneFacts().then(setFacts, () => setFacts(null));
  }, []);

  function run(work: () => Promise<FormState>) {
    startWork(async () => {
      try {
        setAnswer(await work());
      } catch (error) {
        setAnswer({ error: faultMessage(error), done: null });
      }
      setFacts(await readPhoneFacts());
    });
  }

  async function turnOn(): Promise<FormState> {
    const phone = await subscribePhone(publicKey).catch(() => undefined);
    if (phone === undefined) return NOT_REGISTERED;
    return phone === null ? NOT_ALLOWED : turnOnAction(phone);
  }

  async function turnOff(): Promise<FormState> {
    const answered = await turnOffAction();
    await unsubscribePhone();
    return answered;
  }

  const state = facts === null ? null : phoneStateOf(facts, isTurnedOn);
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Notifikasi di HP ini</h2>
      {state === "off" && (
        <>
          <p>
            Dapatkan kegiatan asrama besok setiap pukul 21.00, juga saat MEDALI
            tidak dibuka.
          </p>
          <button
            type="button"
            className={shared.button}
            disabled={pending}
            onClick={() => run(turnOn)}
          >
            Nyalakan
          </button>
        </>
      )}
      {state === "on" && (
        <>
          <fieldset className={shared.roles} disabled={pending}>
            <legend className={shared.label}>Yang dikirim</legend>
            {NOTIFICATION_KINDS.map((kind) => (
              <label key={kind} className={shared.role}>
                <input
                  type="checkbox"
                  checked={!kindsOff.includes(kind)}
                  onChange={(event) => {
                    const isOn = event.target.checked;
                    run(() => setKindAction(kind, isOn));
                  }}
                />
                {KIND_TITLES[kind]}
              </label>
            ))}
          </fieldset>
          <div className={shared.actions}>
            <button
              type="button"
              className={shared.quiet}
              disabled={pending}
              onClick={() => run(sendSampleAction)}
            >
              Kirim contoh
            </button>
            <button
              type="button"
              className={shared.quiet}
              disabled={pending}
              onClick={() => run(turnOff)}
            >
              Matikan
            </button>
          </div>
        </>
      )}
      {state !== null && state !== "on" && state !== "off" && (
        <p className={shared.note}>{NOTES[state]}</p>
      )}
      <FormMessage state={answer} />
    </section>
  );
}
