import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DormChoiceField } from "./dashboard-dorm-choice";

describe("DormChoiceField", () => {
  it("offers the Asrama choices in order, in the address, with the one chosen selected", () => {
    const shown = renderToStaticMarkup(<DormChoiceField chosen="semua" />);

    expect(shown).toContain('action="/asrama/dash"');
    expect(shown).toContain('name="asrama"');
    expect(shown).toContain('aria-label="Asrama"');
    expect(shown.match(/<option[^>]*>[^<]*<\/option>/g)).toEqual([
      '<option value="dana_rakca_and_cipta_bakti">Asrama Dana Rakca dan Cipta Bakti</option>',
      '<option value="semua" selected="">Semua asrama</option>',
      '<option value="wismantara">Asrama Wismantara</option>',
      '<option value="dana_rakca">Asrama Dana Rakca</option>',
      '<option value="cipta_bakti">Asrama Cipta Bakti</option>',
    ]);
  });
});
