"use client";

import { useState } from "react";
import { DialogBox } from "@/ui/dialog-box";
import { BuildingView } from "./building-view";
import styles from "./turning-building.module.css";

const TITLE = "Asrama PKN STAN dalam 3D";

/** The small turning building, which opens the large one in a box. */
export function TurningBuilding() {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.turning}
        aria-label={`Buka ${TITLE}`}
        title={TITLE}
        onClick={() => setOpen(true)}
      />
      {isOpen && (
        <div className={styles.wide}>
          <DialogBox label={TITLE} onClose={() => setOpen(false)}>
            <h2 className={styles.title}>{TITLE}</h2>
            <BuildingView />
          </DialogBox>
        </div>
      )}
    </>
  );
}
