import type { TabLinksProps } from "@/ui/tab-links";

/** The tabs of Konseling as Konselor sees them, with `open` open. */
export function counsellorTabs(open = "kalender"): TabLinksProps {
  return {
    pagePath: "konseling",
    tabs: [
      { path: "tugas", title: "Tugas Saya" },
      { path: "kalender", title: "Kalender" },
      { path: "mahasiswa", title: "Daftar Mahasiswa" },
      { path: "publikasi", title: "Publikasi Kesehatan Mental" },
      { path: "evaluasi", title: "Evaluasi" },
      { path: "pengaturan", title: "Pengaturan" },
    ],
    open,
  };
}
