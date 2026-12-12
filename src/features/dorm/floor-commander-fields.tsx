"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import type { FormStart } from "./form-start";

type Start = Pick<
  FormStart,
  "byFloorCommanders" | "allowsMenstruation" | "allowsGhusl"
>;

/**
 * "Presensi oleh komandan lantai", with "Boleh Haid" and "Boleh Mandi
 * wajib" shown only while it is ticked.
 */
export function FloorCommanderFields({ start }: { start: Start }) {
  const [byCommanders, setByCommanders] = useState(start.byFloorCommanders);
  return (
    <>
      <label className={shared.role}>
        <input
          type="checkbox"
          name="byFloorCommanders"
          defaultChecked={start.byFloorCommanders}
          onChange={(event) => setByCommanders(event.target.checked)}
        />
        <span>
          Presensi oleh komandan lantai
          <small className={shared.detail}>
            Untuk Kategori Ibadah, presensi diisi oleh BAM - Kerohanian.
          </small>
        </span>
      </label>
      {byCommanders && (
        <>
          <label className={shared.role}>
            <input
              type="checkbox"
              name="allowsMenstruation"
              defaultChecked={start.allowsMenstruation}
            />
            Boleh Haid
          </label>
          <label className={shared.role}>
            <input
              type="checkbox"
              name="allowsGhusl"
              defaultChecked={start.allowsGhusl}
            />
            Boleh Mandi wajib
          </label>
        </>
      )}
    </>
  );
}
