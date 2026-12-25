"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { use } from "react";
import styles from "./menu-links.module.css";
import type { MenuItem } from "./menu-types";
import { isWithin, markedPath } from "./page-change";
import { OpeningPage } from "./page-opening";

/** Items next to each other that share a heading, or one item without one. */
interface MenuRun {
  group?: string | undefined;
  items: MenuItem[];
}

/** The menu cut into runs: each heading once, over the items under it. */
export function menuRuns(menu: readonly MenuItem[]): MenuRun[] {
  const runs: MenuRun[] = [];
  for (const item of menu) {
    const last = runs.at(-1);
    if (item.group !== undefined && last?.group === item.group) {
      last.items.push(item);
    } else {
      runs.push({ group: item.group, items: [item] });
    }
  }
  return runs;
}

function MenuLink({ item, marked }: { item: MenuItem; marked: string }) {
  return (
    <li>
      <Link
        href={`/${item.path}`}
        className={styles.link}
        aria-current={isWithin(marked, `/${item.path}`) ? "page" : undefined}
      >
        {item.title}
        {item.count !== undefined && item.count > 0 && (
          <span className={styles.count}>
            {item.count.toLocaleString("id-ID")}
          </span>
        )}
      </Link>
    </li>
  );
}

export function MenuLinks({ menu }: { menu: MenuItem[] }) {
  const addresses = menu.map((item) => `/${item.path}`);
  const marked = markedPath(addresses, use(OpeningPage), usePathname());
  return (
    <ul className={styles.list}>
      {menuRuns(menu).map((run) => {
        if (run.group === undefined) {
          return run.items.map((item) => (
            <MenuLink key={item.path} item={item} marked={marked} />
          ));
        }
        return (
          <li key={`group ${run.group}`}>
            <span className={styles.group}>{run.group}</span>
            <ul className={styles.groupList}>
              {run.items.map((item) => (
                <MenuLink key={item.path} item={item} marked={marked} />
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
