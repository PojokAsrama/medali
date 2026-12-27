import type { AddressParts } from "./dorm-health-address";

/**
 * The parts of the address that another list on the same tab uses, sent
 * along by a form so that its own choices do not undo them.
 */
export function KeptParts({ keep }: { keep: AddressParts }) {
  return keep.map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}
