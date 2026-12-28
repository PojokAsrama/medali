// Sample Tahun akademik of this file: 2982 to 2982.
// Sample NIMs of this file: 9938670000 to 9938670099.
import { describe, expect, it } from "vitest";
import { dormDamagePhotos, dormDamageReports } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { memoryStore } from "@/files/memory-store";
import { addDamageSetting } from "./test-damage";

/*
 * Two saves at the same moment need two connections that both see the
 * saved rows. So these checks have a database of their own, dropped at
 * the end.
 */
const own = withOwnTestDatabase("rusak");

describe("the same damage reported by two residents at the same moment", () => {
  it("keeps one report and one photo, and tells the other where it is", async () => {
    const store = memoryStore();
    const { first, second, report } = await addDamageSetting(
      own.db,
      store,
      {
        year: 2982,
        program: "Prodi Uji Rusak Sekaligus",
        nims: ["9938670001", "9938670002"],
      },
      "R202",
    );

    const both = await own.atOnce(
      () => report(first),
      () => report(second),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later.ok).toBe(false);
    expect(await own.db.select().from(dormDamageReports)).toHaveLength(1);
    expect(await own.db.select().from(dormDamagePhotos)).toHaveLength(1);
    expect(store.files.size).toBe(1);
  });
});
