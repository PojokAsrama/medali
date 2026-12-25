import type { ReactNode } from "react";
import { TurningBuilding } from "@/features/dorm-building/turning-building";

/**
 * Every tab of Asrama: in the colours named in `dorm-colours.css`, with
 * the small turning building at the top right.
 */
export default function DormLayout({ children }: { children: ReactNode }) {
  return (
    <div data-look="dorm">
      <TurningBuilding />
      {children}
    </div>
  );
}
