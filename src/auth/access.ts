import {
  WORSHIP_GROUP_RELIGIONS,
  WORSHIP_GROUPS,
  type WorshipGroup,
} from "@/dorms/worship-groups";
import { RELIGIONS, type Religion } from "@/religions";
import { PAGES, type Page, type PageId, type TabDefinition } from "./pages";
import type { RoleId } from "./role-ids";
import { ACTIONS_PAUSED, type Action, ROLES, type Role } from "./roles";

export interface AccountForAccess {
  id: string;
  roles: readonly RoleId[];
  studyProgramId: number | null;
  studentId: string | null;
}

export type RowLimit =
  | { kind: "all" }
  | {
      kind: "some";
      studyProgramIds: number[];
      /** Account ids of mentors whose mentees may be seen. */
      menteesOf: string[];
      studentIds: string[];
    };

/** The actions a role allows: all of them, less its paused ones while they are paused. */
export function actionsOf(
  role: Pick<Role, "actions" | "pausedActions">,
  paused: boolean = ACTIONS_PAUSED,
): readonly Action[] {
  const { actions, pausedActions } = role;
  if (!paused || pausedActions === undefined) return actions;
  return actions.filter((action) => !pausedActions.includes(action));
}

/** Whether actions are paused for an account: the pause is on and every role of it has some. */
export function hasPausedActions(
  roles: readonly RoleId[],
  paused: boolean = ACTIONS_PAUSED,
): boolean {
  if (!paused || roles.length === 0) return false;
  return roles.every((role) => ROLES[role].pausedActions !== undefined);
}

/** Whether a page opens for an account on a first screen of its own, not on its first tab. */
export function opensOnOwnScreen(
  roles: readonly RoleId[],
  page: PageId,
): boolean {
  if (page !== "dorm" || !mayOpenPage(roles, page)) return false;
  return roles.every((role) => ROLES[role].opensDormOnCards === true);
}

/**
 * Whether a role of an account allows an action. Its paused actions are
 * refused only when every role of the account has some: an account that
 * also holds another role keeps all its actions.
 */
function allows(
  role: RoleId,
  action: Action,
  roles: readonly RoleId[],
): boolean {
  return actionsOf(ROLES[role], hasPausedActions(roles)).includes(action);
}

export function may(roles: readonly RoleId[], action: Action): boolean {
  return roles.some((role) => allows(role, action, roles));
}

/**
 * Whether an account may do an action at least on a floor switched on:
 * it may anyway, or the switch of a floor gives it back. Which floor is
 * switched on is read where the floor is known.
 */
export function mayWhereFloorIsOpen(
  roles: readonly RoleId[],
  action: Action,
): boolean {
  if (may(roles, action)) return true;
  return roles.some((role) => ROLES[role].floorSwitchActions?.includes(action));
}

/**
 * In which dorms an account may do an action on the floors: every dorm,
 * only the one its own student lives in, or none. Any role of the
 * account that allows the action without that limit gives every dorm.
 */
export type DormReach = "every_dorm" | "own_dorm" | "none";

function limitsToOwnDorm(role: RoleId, action: Action): boolean {
  return ROLES[role].ownDormActions?.includes(action) ?? false;
}

export function dormReachForAction(
  roles: readonly RoleId[],
  action: Action,
): DormReach {
  const allowing = roles.filter((role) => allows(role, action, roles));
  if (allowing.length === 0) return "none";
  if (allowing.every((role) => limitsToOwnDorm(role, action))) {
    return "own_dorm";
  }
  return "every_dorm";
}

/** The religions whose residents an account fills the attendance of. */
export type ReligionReach = "every_religion" | readonly Religion[];

/**
 * Whose worship attendance an account may fill: the religions of all its
 * roles that fill it, together. A role that fills it without that limit
 * gives every resident, also one whose religion is not recorded.
 */
export function worshipReachOf(roles: readonly RoleId[]): ReligionReach {
  const reached = new Set<Religion>();
  for (const role of roles) {
    if (!may([role], "fill_worship_attendance")) continue;
    const { worshipReligions } = ROLES[role];
    if (worshipReligions === undefined) return "every_religion";
    for (const religion of worshipReligions) reached.add(religion);
  }
  return RELIGIONS.filter((religion) => reached.has(religion));
}

export function mayOpenPage(roles: readonly RoleId[], page: PageId): boolean {
  return roles.some((role) => ROLES[role].pages.includes(page));
}

/** The pages an account may open, in menu order. */
export function pagesFor(roles: readonly RoleId[]): Page[] {
  return PAGES.filter((page) => mayOpenPage(roles, page.id));
}

function roleFirstPage(role: RoleId): PageId | undefined {
  return ROLES[role].firstPage ?? pagesFor([role])[0]?.id;
}

/** The page an account lands on: the earliest, in menu order, of its roles' first pages. */
export function firstPageFor(roles: readonly RoleId[]): Page | undefined {
  const firstPages = roles.map(roleFirstPage);
  return PAGES.find((page) => firstPages.includes(page.id));
}

/**
 * Whether a page is open to these roles only while the account's student
 * lives in the dorm: every role that opens it asks for a resident.
 */
export function needsDormResident(
  roles: readonly RoleId[],
  page: PageId,
): boolean {
  const openers = roles.filter((role) => ROLES[role].pages.includes(page));
  if (openers.length === 0) return false;
  return openers.every(
    (role) => ROLES[role].residentPages?.includes(page) ?? false,
  );
}

/** The pages for the menu of an account that lives in the dorm or not. */
export function pagesForAccount(
  roles: readonly RoleId[],
  livesInDorm: boolean,
): Page[] {
  if (livesInDorm) return pagesFor(roles);
  return pagesFor(roles).filter((page) => !needsDormResident(roles, page.id));
}

type TabsByPage = Partial<Record<PageId, readonly string[]>>;

/** Whether the switch of a floor gives an account back a tab of a page. */
export function hasFloorSwitchTabs(
  roles: readonly RoleId[],
  page: PageId,
): boolean {
  if (!hasPausedActions(roles)) return false;
  return roles.some((role) => {
    const tabs: TabsByPage = ROLES[role].floorSwitchTabs ?? {};
    return (tabs[page]?.length ?? 0) > 0;
  });
}

/** Whether an account gets a tab of a page more while its student is Kaping. */
export function hasKapingTabs(roles: readonly RoleId[], page: PageId): boolean {
  return roles.some((role) => {
    const tabs: TabsByPage = ROLES[role].kapingTabs ?? {};
    return (tabs[page]?.length ?? 0) > 0;
  });
}

/** What of the student of an account opens tabs that its roles alone do not. */
export interface StudentStanding {
  /** Lives on a floor switched on. */
  isFloorOpen?: boolean;
  /** Is an active kakak pendamping. */
  isKaping?: boolean;
}

/**
 * Whether a role of an account has a tab. Its paused tabs are closed when
 * its paused actions are, but for those the switch of a floor opens, when
 * the account lives on a floor that is on.
 */
function roleHasTab(
  role: RoleId,
  page: PageId,
  tab: string,
  roles: readonly RoleId[],
  { isFloorOpen = false, isKaping = false }: StudentStanding = {},
): boolean {
  const tabs: TabsByPage = ROLES[role].tabs;
  const kaping: TabsByPage = ROLES[role].kapingTabs ?? {};
  if (isKaping && kaping[page]?.includes(tab)) return true;
  const switched: TabsByPage = ROLES[role].floorSwitchTabs ?? {};
  const pausedTabs: TabsByPage = ROLES[role].pausedTabs ?? {};
  const isPaused = pausedTabs[page]?.includes(tab) ?? false;
  const isGivenBack = isFloorOpen && (switched[page]?.includes(tab) ?? false);
  if (isPaused && !isGivenBack && hasPausedActions(roles)) return false;
  return tabs[page]?.includes(tab) ?? false;
}

/**
 * The tabs of one page an account may open, in the page's order, with
 * those the standing of its student opens.
 */
export function tabsFor(
  roles: readonly RoleId[],
  pageId: PageId,
  standing: StudentStanding = {},
): TabDefinition[] {
  const page = PAGES.find((candidate) => candidate.id === pageId);
  if (!page || !("tabs" in page)) return [];
  return page.tabs.filter((tab) =>
    roles.some((role) => roleHasTab(role, pageId, tab.id, roles, standing)),
  );
}

export function mayOpenTab(
  roles: readonly RoleId[],
  page: PageId,
  tab: string,
): boolean {
  if (!mayOpenPage(roles, page)) return false;
  return roles.some((role) => roleHasTab(role, page, tab, roles));
}

/** The limits of these roles of an account together. */
function rowLimitOf(
  account: AccountForAccess,
  roles: readonly RoleId[],
): RowLimit {
  const rules = roles.map((role) => ROLES[role].rows);
  if (rules.includes("all")) return { kind: "all" };

  const studyProgramIds: number[] = [];
  const menteesOf: string[] = [];
  const studentIds: string[] = [];
  if (rules.includes("own_program") && account.studyProgramId !== null) {
    studyProgramIds.push(account.studyProgramId);
  }
  if (rules.includes("own_mentees")) {
    menteesOf.push(account.id);
  }
  if (rules.includes("self") && account.studentId !== null) {
    studentIds.push(account.studentId);
  }
  return { kind: "some", studyProgramIds, menteesOf, studentIds };
}

/**
 * Which student rows an account may see through an action: the limits of
 * only those of its roles that allow the action. Another role of the
 * account adds no rows, however many it sees on its own screens.
 */
export function rowLimitForAction(
  account: AccountForAccess,
  action: Action,
): RowLimit {
  const allowing = account.roles.filter((role) =>
    allows(role, action, account.roles),
  );
  return rowLimitOf(account, allowing);
}

/**
 * The same for a page that no action guards: the limits of only those
 * roles of the account that open the page.
 */
export function rowLimitForPage(
  account: AccountForAccess,
  page: PageId,
): RowLimit {
  const opening = account.roles.filter((role) =>
    ROLES[role].pages.includes(page),
  );
  return rowLimitOf(account, opening);
}

/**
 * The same for a tab that no action guards: the limits of only those
 * roles of the account that open the tab. A role that opens the page
 * but not this tab adds no rows to it.
 */
export function rowLimitForTab(
  account: AccountForAccess,
  page: PageId,
  tab: string,
): RowLimit {
  const opening = account.roles.filter((role) => mayOpenTab([role], page, tab));
  return rowLimitOf(account, opening);
}

/** The groups of Kerohanian whose daily officers an account manages. */
export function officerGroupsOf(roles: readonly RoleId[]): WorshipGroup[] {
  if (!may(roles, "manage_worship_officers")) return [];
  const reach = worshipReachOf(roles);
  if (reach === "every_religion") return [...WORSHIP_GROUPS];
  return WORSHIP_GROUPS.filter((group) =>
    WORSHIP_GROUP_RELIGIONS[group].every((religion) =>
      reach.includes(religion),
    ),
  );
}
