import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Poster } from "./read-posters";
import { RunningPosters } from "./running-posters";

function poster(title: string): Poster {
  return {
    id: title,
    title,
    category: "character_campaign",
    description: null,
    startsOn: "2026-12-07",
    endsOn: "2026-12-13",
    cohortYears: [],
    studyProgramIds: [],
    version: "2026-12-07T00:00:00.000Z",
    hasPicture: true,
  };
}

function screenOf(posters: Poster[]): string {
  return renderToStaticMarkup(<RunningPosters posters={posters} />);
}

describe("RunningPosters", () => {
  it("shows nothing while no poster runs", () => {
    expect(screenOf([])).toBe("");
  });

  it("shows one poster with its category, and no buttons to slide", () => {
    const screen = screenOf([poster("Jujur")]);

    expect(screen).toContain("Kampanye Karakter");
    expect(screen).toContain('alt="Poster Jujur"');
    expect(screen).not.toContain("Berikutnya");
  });

  it("loads the picture at once: one with no size yet never loads lazily", () => {
    expect(screenOf([poster("Jujur")])).not.toContain('loading="lazy"');
  });

  it("shows several in the order given, with the buttons to slide", () => {
    const screen = screenOf([poster("Jujur"), poster("Disiplin")]);

    expect(screen.indexOf("Jujur")).toBeLessThan(screen.indexOf("Disiplin"));
    expect(screen).toContain("Poster 1 dari 2");
    expect(screen).toContain("Berikutnya");
  });

  it("says so where a picture is not kept", () => {
    const screen = screenOf([{ ...poster("Jujur"), hasPicture: false }]);

    expect(screen).toContain("Gambar belum tersedia");
    expect(screen).not.toContain("<img");
  });
});
