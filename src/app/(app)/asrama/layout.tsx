import type { ReactNode } from "react";
import { DormLogos } from "@/features/dorm-look/dorm-logos";

/**
 * Every tab of Asrama: in the colours named in `dorm-colours.css`, with
 * the logos at the top.
 */
export default function DormLayout({ children }: { children: ReactNode }) {
  return (
    <div data-look="dorm">
      <DormLogos />
      {children}
    </div>
  );
}
