import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NO_FILTERS } from "./group-list-address";
import { GroupListFilterRow } from "./group-list-filters";

const CHOICES = { programs: [{ id: 3, name: "D3 Pajak" }], stages: [1, 3] };

describe("GroupListFilterRow", () => {
  it("offers Semua tahapan and each Tahapan the groups hold, by its name", () => {
    const html = renderToStaticMarkup(
      <GroupListFilterRow
        filters={{ ...NO_FILTERS, stage: 3 }}
        choices={CHOICES}
      />,
    );

    expect(html).toContain('aria-label="Tahapan"');
    expect(html).toContain('<option value="">Semua tahapan</option>');
    expect(html).toContain('<option value="1">Tahap Penanaman</option>');
    expect(html).toContain(
      '<option value="3" selected="">Tahap Pengembangan</option>',
    );
    expect(html).not.toContain("angkatan");
  });
});
