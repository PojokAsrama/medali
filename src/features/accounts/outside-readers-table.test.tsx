import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  OUTSIDE_READ_TITLES,
  OUTSIDE_READER_IDS,
  OUTSIDE_READERS,
} from "@/auth/outside-readers";
import { OutsideReadersTable } from "./outside-readers-table";

describe("OutsideReadersTable", () => {
  const table = renderToStaticMarkup(<OutsideReadersTable />);

  it.each(OUTSIDE_READER_IDS)("shows %s with each thing it may read", (id) => {
    const { title, reads } = OUTSIDE_READERS[id];

    expect(table).toContain(`<b>${title}</b>`);
    for (const read of reads) {
      expect(table).toContain(`<li>${OUTSIDE_READ_TITLES[read]}</li>`);
    }
  });
});
