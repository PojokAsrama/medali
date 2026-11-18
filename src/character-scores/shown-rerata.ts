/** A Rerata with two decimals, such as 84,96 or 80,00, or "-" for none. */
export function shownRerata(rerata: number | null): string {
  if (rerata === null) return "-";
  return rerata.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
