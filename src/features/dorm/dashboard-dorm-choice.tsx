import { AutoSubmitForm } from "@/ui/auto-submit-form";
import shared from "@/ui/data-screen.module.css";
import { DASHBOARD_ADDRESS } from "./dashboard-address";
import {
  DASHBOARD_DORM_CHOICES,
  type DashboardDormChoice,
  dormChoiceWords,
} from "./dashboard-dorms";

/**
 * The choice Asrama of Dashboard asrama. Picking one opens the dashboard
 * on it, from the first page of Kehadiran kegiatan.
 */
export function DormChoiceField({ chosen }: { chosen: DashboardDormChoice }) {
  return (
    <AutoSubmitForm action={DASHBOARD_ADDRESS}>
      <div className={shared.filters}>
        <select
          name="asrama"
          className={shared.input}
          defaultValue={chosen}
          aria-label="Asrama"
        >
          {DASHBOARD_DORM_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {dormChoiceWords(choice)}
            </option>
          ))}
        </select>
      </div>
    </AutoSubmitForm>
  );
}
