import type { FormState } from "@/ui/form-message";

/** What a save of "Presensi lantai" says back, with what the form sends next. */
export interface FloorFormState extends FormState {
  /**
   * Which save of the floor the form holds. It stays the same after a
   * refusal, and is that of the floor just kept after a save.
   */
  version: number;
}
