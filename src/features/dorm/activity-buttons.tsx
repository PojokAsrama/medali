import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import {
  eraseActivityAction,
  markDayOffAction,
  removeActivityAction,
  restoreActivityAction,
} from "./activity-actions";
import { eraseQuestion } from "./activity-words";
import { ChangeButton } from "./change-button";

/** "Tiada kegiatan" on one day of a repeating activity. It asks first. */
export function DayOffButton({
  id,
  day,
  question,
  onDone,
}: {
  id: string;
  day: string;
  question: string;
  onDone: (message: string) => void;
}) {
  return (
    <ChangeButton
      send={() => markDayOffAction(id, day)}
      question={question}
      look={shared.danger}
      onDone={onDone}
    >
      Tiada kegiatan
    </ChangeButton>
  );
}

/** "Hapus kegiatan" in the form of an activity. It asks first. */
export function RemoveActivityButton({
  id,
  onRemoved,
}: {
  id: string;
  onRemoved: (message: string) => void;
}) {
  return (
    <span className={styles.pushedEnd}>
      <ChangeButton
        send={() => removeActivityAction(id)}
        question="Hapus kegiatan asrama ini?"
        look={shared.danger}
        onDone={onRemoved}
      >
        Hapus kegiatan
      </ChangeButton>
    </span>
  );
}

/**
 * "Hapus beserta riwayat" in the form of an activity, for BAM - Kabid
 * Sisfo. It asks first, naming the counted dates that go with it.
 */
export function EraseActivityButton({
  id,
  name,
  countedDays,
  onErased,
}: {
  id: string;
  name: string;
  countedDays: number;
  onErased: (message: string) => void;
}) {
  return (
    <ChangeButton
      send={() => eraseActivityAction(id, countedDays)}
      question={eraseQuestion(name, countedDays)}
      look={shared.danger}
      onDone={onErased}
    >
      Hapus beserta riwayat
    </ChangeButton>
  );
}

/** "Urungkan" beside the message of a removal: brings the activity back. */
export function RestoreActivityButton({
  id,
  onRestored,
}: {
  id: string;
  onRestored: (message: string) => void;
}) {
  return (
    <ChangeButton
      send={() => restoreActivityAction(id)}
      question={null}
      look={shared.link}
      onDone={onRestored}
    >
      Urungkan
    </ChangeButton>
  );
}
