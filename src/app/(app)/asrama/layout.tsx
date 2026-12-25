import type { ReactNode } from "react";

/** Every tab of Asrama, in the colours named in `dorm-colours.css`. */
export default function DormLayout({ children }: { children: ReactNode }) {
  return <div data-look="dorm">{children}</div>;
}
