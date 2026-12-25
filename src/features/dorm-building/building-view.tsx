"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./building.module.css";
import type { BuildingScene } from "./building-scene";
import {
  type BuildingMode,
  LOADING_WORDS,
  NO_3D_WORDS,
} from "./building-words";
import { FLOORS, TOP_FLOOR } from "./floor-plan";
import { useFullView } from "./full-view";

type Stage = "loading" | "ready" | "no_3d";

const MODES: { mode: BuildingMode; label: string }[] = [
  { mode: "outside", label: "Tampak luar" },
  { mode: "inside", label: "Lihat dalam" },
];

function asksForLessMovement(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The 3D dorm building of the BAM profile web. The code and the model of
 * the 3D come after the page shows; until then, and on a device without
 * 3D, a picture of the building stands in their place.
 */
export function BuildingView() {
  const part = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BuildingScene | null>(null);
  const [stage, setStage] = useState<Stage>("loading");
  const [words, setWords] = useState(LOADING_WORDS);
  const [mode, setMode] = useState<BuildingMode>("outside");
  const [floor, setFloor] = useState<number>(TOP_FLOOR);
  const { isFull, toggle } = useFullView(part);

  useEffect(() => {
    let isLeft = false;
    let own: BuildingScene | null = null;

    async function start(place: HTMLElement) {
      const { BuildingScene } = await import("./building-scene");
      if (isLeft) return;
      own = new BuildingScene(place, !asksForLessMovement(), setWords);
      await own.load();
      if (isLeft) return;
      scene.current = own;
      setStage("ready");
    }

    if (host.current) {
      start(host.current).catch(() => {
        own?.close();
        own = null;
        if (isLeft) return;
        setStage("no_3d");
        setWords(NO_3D_WORDS);
      });
    }
    return () => {
      isLeft = true;
      scene.current = null;
      own?.close();
    };
  }, []);

  function show(chosen: BuildingMode) {
    setMode(chosen);
    scene.current?.setMode(chosen);
  }

  function showFloor(chosen: number) {
    setFloor(chosen);
    scene.current?.setFloor(chosen);
  }

  function enterRoom() {
    if (mode === "outside") show("inside");
    // Floor 1 has halls only, so the room shown is the one above it.
    if (floor === 1) showFloor(2);
    scene.current?.enterRoom();
  }

  return (
    <section
      ref={part}
      className={isFull ? `${styles.building} ${styles.full}` : styles.building}
      aria-label="Gedung asrama dalam 3D"
    >
      <div
        ref={host}
        className={
          stage === "ready" ? styles.stage : `${styles.stage} ${styles.picture}`
        }
        role="img"
        aria-label="Gedung Asrama PKN STAN"
      />
      {stage === "ready" && (
        <div className={styles.bar}>
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for the fields of a form. */}
          <div
            className={styles.modes}
            role="group"
            aria-label="Tampilan gedung"
          >
            {MODES.map((choice) => (
              <button
                key={choice.mode}
                type="button"
                className={styles.mode}
                aria-pressed={mode === choice.mode}
                onClick={() => show(choice.mode)}
              >
                {choice.label}
              </button>
            ))}
          </div>
          <button type="button" className={styles.room} onClick={enterRoom}>
            Masuk kamar →
          </button>
        </div>
      )}
      {mode === "inside" && (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset is for the fields of a form.
        <div className={styles.floors} role="group" aria-label="Pilih lantai">
          {FLOORS.map((choice) => (
            <button
              key={choice}
              type="button"
              className={styles.floor}
              aria-pressed={floor === choice}
              onClick={() => showFloor(choice)}
            >
              Lt {choice}
            </button>
          ))}
        </div>
      )}
      <div className={styles.foot}>
        <p className={styles.words} aria-live="polite">
          {words}
        </p>
        {stage === "ready" && (
          <button
            type="button"
            className={styles.fullButton}
            aria-label={
              isFull ? "Keluar dari layar penuh" : "Lihat 3D layar penuh"
            }
            onClick={toggle}
          >
            <FullIcon isFull={isFull} />
          </button>
        )}
      </div>
    </section>
  );
}

function FullIcon({ isFull }: { isFull: boolean }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={
          isFull
            ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
            : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
        }
      />
    </svg>
  );
}
