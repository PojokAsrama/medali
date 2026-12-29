import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

/** The width and height a PNG file says it has. */
function pngSize(path: string): string {
  const file = readFileSync(path);
  return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
}

describe("the data for the home screen", () => {
  const data = manifest();

  it("opens MEDALI full screen, under its own name", () => {
    expect(data.short_name).toBe("MEDALI");
    expect(data.display).toBe("standalone");
  });

  it("has every icon it names, in the size it says", () => {
    const icons = data.icons ?? [];
    expect(icons.map((icon) => icon.sizes)).toContain("192x192");
    expect(icons.map((icon) => icon.sizes)).toContain("512x512");
    for (const icon of icons) {
      expect(existsSync(`public${icon.src}`)).toBe(true);
      expect(pngSize(`public${icon.src}`)).toBe(icon.sizes);
    }
  });

  it("has the icon an iPhone takes", () => {
    expect(pngSize("src/app/apple-icon.png")).toBe("180x180");
  });

  it("uses the backing colour of the logo", () => {
    const tokens = readFileSync("src/ui/tokens.css", "utf8");
    expect(tokens).toContain(`--logo-backing: ${data.background_color};`);
  });
});
