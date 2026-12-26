/*
 * The colours of the 3D building, as the BAM profile web draws it. The 3D
 * library takes numbers, not the names of the style files, so they are
 * named here, and are the same in light and dark mode.
 */
export const MODEL_COLOURS = {
  sky: 0xffffff,
  skyBelow: 0x8fa3c4,
  sun: 0xfffaf0,
  fill: 0xdfe9ff,
  ground: 0xe9eff8,
  groundLine: 0xc9d6ea,
  slab: 0xf4f6f8,
  room: 0x8db4ff,
  sharedPlace: 0x1f50bb,
  dryingPlace: 0xcfd6de,
  edge: 0xffffff,
  scan: 0x8db4ff,
  scanEdge: 0x6fa8ff,
  spark: 0xbfd6ff,
  skin: 0xf0c8a0,
  clothesBase: 0xffffff,
} as const;

export const FURNITURE_COLOURS = {
  frame: 0x262b33,
  mattress: 0x22346f,
  panel: 0xd8b678,
  wardrobe: 0xeee6d2,
  deskTop: 0xd7b27a,
  deskBody: 0x2b3038,
  chair: 0xcaa47a,
  chairLeg: 0x2b3038,
} as const;

/** One for each of the four figures of a room. */
export const CLOTHES = [0x1f50bb, 0x6fa8ff, 0x8db4ff, 0x95a1b4] as const;
