/*
 * How a day of Jadwal harian is told: its parts, and what goes on now
 * and comes next. Read in the browser too, so nothing here may take from
 * the database code.
 */

/** The parts of a day; an activity is in the first that ends after its first hour. */
const DAY_PARTS = [
  { title: "Pagi", before: "11:00" },
  { title: "Siang", before: "15:00" },
  { title: "Sore dan malam", before: "24:00" },
] as const;

export interface DayPart<Item> {
  title: string;
  items: Item[];
}

/**
 * The activities of a day under Pagi (before 11.00), Siang (before
 * 15.00), and Sore dan malam, by the hour each starts, in the order
 * given. A part without an activity is left out.
 */
export function dayPartsOf<Item>(
  items: readonly Item[],
  startOf: (item: Item) => string,
): DayPart<Item>[] {
  const parts: DayPart<Item>[] = DAY_PARTS.map(({ title }) => ({
    title,
    items: [],
  }));
  for (const item of items) {
    const place = DAY_PARTS.findIndex((part) => startOf(item) < part.before);
    parts[place]?.items.push(item);
  }
  return parts.filter((part) => part.items.length > 0);
}
