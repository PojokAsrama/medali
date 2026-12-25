import { mayOpenPage, mayOpenTab, needsDormResident } from "./access";
import { PAGES, type PageId } from "./pages";
import type { RoleId } from "./role-ids";
import {
  ROLES,
  SHORT_MENU_ON,
  type ShortMenuEntry,
  type ShortMenuLink,
} from "./roles";

/** One line of the short menu, under the heading of its group if it has one. */
export interface ShortMenuItem {
  path: string;
  title: string;
  group?: string;
}

/** Whether an account sees the short menu: the switch is on and every role of it has one. */
export function usesShortMenu(
  roles: readonly RoleId[],
  shortMenuOn: boolean = SHORT_MENU_ON,
): boolean {
  if (!shortMenuOn || roles.length === 0) return false;
  return roles.every((role) => ROLES[role].shortMenu !== undefined);
}

function linksOf(entry: ShortMenuEntry): readonly ShortMenuLink[] {
  return "links" in entry ? entry.links : [entry];
}

/** The address and title of a link, or null when the account may not open it. */
function resolve(
  link: ShortMenuLink,
  roles: readonly RoleId[],
  livesInDorm: boolean,
): { path: string; title: string } | null {
  const page = PAGES.find((candidate) => candidate.id === link.page);
  if (!page || !mayOpenPage(roles, page.id)) return null;
  if (!livesInDorm && needsDormResident(roles, page.id)) return null;
  if (link.tab === undefined) {
    return { path: page.path, title: link.title ?? page.title };
  }
  const tab = "tabs" in page ? page.tabs.find((t) => t.id === link.tab) : null;
  if (!tab || !mayOpenTab(roles, page.id, tab.id)) return null;
  return { path: `${page.path}/${tab.path}`, title: link.title ?? tab.title };
}

function entriesOf(roles: readonly RoleId[]): ShortMenuEntry[] {
  return roles.flatMap((role) => ROLES[role].shortMenu ?? []);
}

/** The short menu of an account, in its order, leaving out what it may not open. */
export function shortMenuItems(
  roles: readonly RoleId[],
  livesInDorm: boolean,
): ShortMenuItem[] {
  const items: ShortMenuItem[] = [];
  for (const entry of entriesOf(roles)) {
    const group = "links" in entry ? entry.title : undefined;
    for (const link of linksOf(entry)) {
      const shown = resolve(link, roles, livesInDorm);
      if (shown === null) continue;
      if (items.some((item) => item.path === shown.path)) continue;
      items.push(group === undefined ? shown : { ...shown, group });
    }
  }
  return items;
}

/**
 * The title of the short menu item of a tab, which the tab's page carries
 * in place of its tab bar, or null when the account has no short menu or
 * no item for it.
 */
export function shortTabTitle(
  roles: readonly RoleId[],
  page: PageId,
  tab: string,
  shortMenuOn: boolean = SHORT_MENU_ON,
): string | null {
  if (!usesShortMenu(roles, shortMenuOn)) return null;
  const links = entriesOf(roles).flatMap(linksOf);
  const link = links.find((one) => one.page === page && one.tab === tab);
  if (!link) return null;
  return resolve(link, roles, true)?.title ?? null;
}
