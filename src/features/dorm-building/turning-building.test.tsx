import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuildingView } from "./building-view";
import { TurningBuilding } from "./turning-building";

const FOLDER = "src/features/dorm-building";

describe("the small turning building", () => {
  it("is a button that says what it opens, with the box closed at first", () => {
    const markup = renderToStaticMarkup(<TurningBuilding />);

    expect(markup).toContain('aria-label="Buka Asrama PKN STAN dalam 3D"');
    expect(markup).not.toContain("<dialog");
  });

  it("stands still on a device that asks for less movement", () => {
    const styles = readFileSync(
      `${FOLDER}/turning-building.module.css`,
      "utf8",
    );
    const tokens = readFileSync("src/ui/tokens.css", "utf8");
    const [, lessMovement = ""] = tokens.split(
      "@media (prefers-reduced-motion: reduce)",
    );

    expect(styles).toContain(
      "animation-play-state: var(--turning-building-play);",
    );
    expect(lessMovement).toContain("--turning-building-play: paused;");
  });
});

describe("the large 3D building", () => {
  it("shows a picture and no button that cannot work yet while it loads", () => {
    const markup = renderToStaticMarkup(<BuildingView />);

    expect(markup).toContain("Memuat model 3D…");
    expect(markup).toContain('aria-label="Gedung Asrama PKN STAN"');
    expect(markup).not.toContain("<button");
  });

  it("brings the 3D library in only where the building shows", () => {
    const view = readFileSync(`${FOLDER}/building-view.tsx`, "utf8");

    expect(view).toContain('await import("./building-scene")');
    expect(view).not.toMatch(/from "three/);
  });
});
