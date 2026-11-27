import Link from "next/link";
import { DORM_SHORT_NAMES, type DormId } from "@/dorms/dorms";
import { FinalCategoryBadge } from "@/health-notes/category-badge";
import { CategoryBars } from "@/health-notes/category-bars";
import { CATEGORY_WORDS } from "@/health-notes/category-words";
import {
  FITNESS_CATEGORIES,
  type FitnessCategory,
} from "@/health-notes/fitness-ids";
import { NO_NOTE_YET } from "@/health-notes/health-words";
import { countWords } from "@/health-notes/shown-count";
import shared from "@/ui/data-screen.module.css";
import board from "./dashboard.module.css";
import type { PhysicalPanel } from "./dashboard-health";
import type { CareRow, DormCategories } from "./dashboard-health-recap";
import {
  CARE_HEADING,
  CARE_LINK,
  DORM_HELD_BACK,
  HELD_BACK_CELL,
  NOBODY_NEEDS_CARE,
  NOBODY_TESTED,
  PHYSICAL_TOO_FEW,
  testedLine,
} from "./dashboard-health-words";
import { DORM_HEALTH_ADDRESS } from "./dorm-health-address";

function cellWords(
  counts: DormCategories | null,
  category: FitnessCategory,
): string {
  if (counts === null) return HELD_BACK_CELL;
  return countWords(counts[category]);
}

/** Each dorm's counts, and the dorms of the Asrama choice, whose rows are shown. */
interface DormCounts {
  byDorm: Record<DormId, DormCategories | null>;
  dorms: readonly DormId[];
}

/**
 * Each chosen dorm's count per category, "–" in each for a dorm held
 * back. On a phone each dorm is a card of its own.
 */
function DormTable({ byDorm, dorms }: DormCounts) {
  const anyHeldBack = dorms.some((dorm) => byDorm[dorm] === null);
  return (
    <>
      <DormRows byDorm={byDorm} dorms={dorms} />
      {anyHeldBack && <p className={board.more}>{DORM_HELD_BACK}</p>}
    </>
  );
}

function DormRows({ byDorm, dorms }: DormCounts) {
  return (
    <table className={`${shared.table} ${shared.stacked} ${board.dormTable}`}>
      <thead>
        <tr>
          <th>Asrama</th>
          {FITNESS_CATEGORIES.map((category) => (
            <th key={category}>{CATEGORY_WORDS[category]}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {dorms.map((dorm) => (
          <tr key={dorm}>
            <td className={shared.rowHeading} data-title="Asrama">
              {DORM_SHORT_NAMES[dorm]}
            </td>
            {FITNESS_CATEGORIES.map((category) => (
              <td key={category} data-title={CATEGORY_WORDS[category]}>
                {cellWords(byDorm[dorm], category)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The panel as the server sent it, and the dorms of the Asrama choice. */
interface PhysicalShown {
  physical: PhysicalPanel;
  dorms: readonly DormId[];
}

function PhysicalCounts({ physical, dorms }: PhysicalShown) {
  const { recap, byDorm, limits } = physical;
  if (recap.kind === "untested") {
    return <p className={shared.empty}>{NOBODY_TESTED}</p>;
  }
  if (recap.kind === "too_few" || byDorm === null) {
    return <p className={shared.empty}>{PHYSICAL_TOO_FEW}</p>;
  }
  return (
    <>
      <CategoryBars counts={recap.byCategory} limits={limits} />
      <DormTable byDorm={byDorm} dorms={dorms} />
    </>
  );
}

function CareItem({ row }: { row: CareRow }) {
  return (
    <li className={board.outItem}>
      <span className={board.careStatus}>
        <FinalCategoryBadge final={row.final} showsMark />
      </span>
      <div className={board.careBody}>
        <b>{row.name}</b> <span className={board.sub}>{row.room}</span>
        <span className={shared.detail}>{row.note ?? NO_NOTE_YET}</span>
      </div>
    </li>
  );
}

/** The residents who need care, heaviest first, with a link to the full list. */
function CareList({ care }: { care: readonly CareRow[] }) {
  return (
    <>
      <h3 className={board.subheading}>{CARE_HEADING}</h3>
      {care.length === 0 ? (
        <p className={shared.empty}>{NOBODY_NEEDS_CARE}</p>
      ) : (
        <ul className={board.outList}>
          {care.map((row) => (
            <CareItem key={row.id} row={row} />
          ))}
        </ul>
      )}
      <p className={board.more}>
        <Link href={DORM_HEALTH_ADDRESS}>{CARE_LINK}</Link>
      </p>
    </>
  );
}

/**
 * "Kesehatan jasmani penghuni": how many residents in reach are tested,
 * a bar per category and each chosen dorm's counts, as the server sent
 * them, and for an account that may see names, the residents who need
 * care.
 */
export function PhysicalHealthPanel({ physical, dorms }: PhysicalShown) {
  const { recap } = physical;
  return (
    <section className={shared.panel}>
      <div className={board.head}>
        <h2 className={shared.heading}>Kesehatan jasmani penghuni</h2>
        {recap.kind === "shown" && (
          <span className={board.sub}>
            {testedLine(recap.tested, recap.students)}
          </span>
        )}
      </div>
      <PhysicalCounts physical={physical} dorms={dorms} />
      {physical.care !== null && <CareList care={physical.care} />}
    </section>
  );
}
