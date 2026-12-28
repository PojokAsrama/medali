"use client";

import { Component, type ReactNode } from "react";
import shared from "./data-screen.module.css";
import styles from "./waiting-part.module.css";

/**
 * What a part of a screen shows in its place when it cannot load because
 * of a fault. The fault's own words are never shown: they may name what
 * is inside the server.
 */
export function PartFaultNotice({ heading }: { heading: string }) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>{heading}</h2>
      <p className={styles.faultWords}>
        Bagian ini tidak dapat ditampilkan. Bagian lain tetap dapat dibaca. Muat
        ulang halaman untuk mencoba lagi.
      </p>
      <div className={styles.faultActions}>
        {/* The whole page loads anew, every part with it. */}
        <button
          type="button"
          className={shared.button}
          onClick={() => window.location.reload()}
        >
          Muat ulang halaman
        </button>
      </div>
    </section>
  );
}

interface PartFaultState {
  failed: boolean;
}

/**
 * Holds a fault of one part of a screen, so that part says so and the
 * other parts still show.
 */
export class PartFault extends Component<
  { heading: string; children: ReactNode },
  PartFaultState
> {
  override state: PartFaultState = { failed: false };

  static getDerivedStateFromError(): PartFaultState {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return <PartFaultNotice heading={this.props.heading} />;
    }
    return this.props.children;
  }
}
