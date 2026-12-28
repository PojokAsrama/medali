import styles from "./activity-categories.module.css";
import type { ActivityCategory } from "./activity-ids";
import { CATEGORY_WORDS } from "./activity-words";

/** The Kategori of an activity: its word, in its colour. */
export function CategoryLabel({ category }: { category: ActivityCategory }) {
  return (
    <span className={`${styles[category]} ${styles.label}`}>
      {CATEGORY_WORDS[category]}
    </span>
  );
}
