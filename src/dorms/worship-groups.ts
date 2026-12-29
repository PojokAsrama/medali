import type { Religion } from "@/religions";

/** The groups of BAM - Kerohanian, each for the residents of its religions. */
export const WORSHIP_GROUPS = [
  "islam",
  "protestant",
  "catholic",
  "hindu_buddha",
] as const;

export type WorshipGroup = (typeof WORSHIP_GROUPS)[number];

export const WORSHIP_GROUP_RELIGIONS: Record<
  WorshipGroup,
  readonly Religion[]
> = {
  islam: ["islam"],
  protestant: ["protestant"],
  catholic: ["catholic"],
  hindu_buddha: ["hindu", "buddhist", "confucian"],
};

export const WORSHIP_GROUP_WORDS: Record<WorshipGroup, string> = {
  islam: "Islam",
  protestant: "Kristen Protestan",
  catholic: "Kristen Katolik",
  hindu_buddha: "Hindu-Buddha",
};
