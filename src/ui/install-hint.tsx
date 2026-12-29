"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import shared from "./data-screen.module.css";
import styles from "./install-hint.module.css";
import { takeInstallHint } from "./install-hint-rule";
import { deviceStorage } from "./survey-drafts";

/** Whether an iPhone or another browser opened the app from its icon. */
function openedFromHomeScreen(): boolean {
  const iphone = navigator as Navigator & { standalone?: boolean };
  return (
    iphone.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

/**
 * How to add MEDALI to an iPhone, which offers no button of its own for
 * it. It stands on the first page only, until closed or left.
 */
export function InstallHint() {
  const pathname = usePathname();
  const [shownOn, setShownOn] = useState<string | null>(null);

  useEffect(() => {
    const visit = {
      userAgent: navigator.userAgent,
      fromHomeScreen: openedFromHomeScreen(),
    };
    if (takeInstallHint(visit, deviceStorage())) {
      setShownOn(window.location.pathname);
    }
  }, []);

  useEffect(() => {
    setShownOn((shown) => (shown === pathname ? shown : null));
  }, [pathname]);

  if (shownOn !== pathname) return null;
  return (
    <aside className={styles.hint} aria-label="Pasang MEDALI">
      <p>
        Pasang MEDALI di iPhone ini: tekan tombol <strong>Bagikan</strong>, lalu
        pilih <strong>Tambah ke Layar Utama</strong>.
      </p>
      <button
        type="button"
        className={shared.quiet}
        onClick={() => setShownOn(null)}
      >
        Tutup
      </button>
    </aside>
  );
}
