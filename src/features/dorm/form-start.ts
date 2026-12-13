import type { Religion } from "@/religions";
import type {
  ActivityCategory,
  Audience,
  Organiser,
  OtherHours,
  RoutinePattern,
  RundownLine,
} from "./activity-ids";
import type { ActivityRow } from "./activity-row";

/** What the activity form holds when it opens. */
export interface FormStart {
  name: string;
  category: ActivityCategory;
  location: string;
  pattern: RoutinePattern;
  weekdays: number[];
  monthDay: number;
  startsOn: string;
  endsOn: string;
  /** Tanggal of a one-off activity. */
  day: string;
  startTime: string;
  endTime: string;
  otherHours: OtherHours[];
  organiser: Organiser;
  organiserName: string;
  audience: Audience;
  /** Empty for Semua agama and Semua prodi. */
  religions: Religion[];
  studyProgramIds: number[];
  isRequired: boolean;
  byFloorCommanders: boolean;
  allowsMenstruation: boolean;
  allowsGhusl: boolean;
  /** Null for "Tidak ada". */
  lateTypeId: string | null;
  absentTypeId: string | null;
  daysOff: string[];
  rundown: RundownLine[];
}

/**
 * A new activity starts on the day that is open, from 16:00 to 17:30,
 * daily, for every resident, required, with one empty line of Rincian
 * kegiatan, as in the prototype.
 */
export function newStart(day: string): FormStart {
  return {
    name: "",
    category: "roll_call",
    location: "",
    pattern: "daily",
    weekdays: [],
    monthDay: 1,
    startsOn: day,
    endsOn: "",
    day,
    startTime: "16:00",
    endTime: "17:30",
    otherHours: [],
    organiser: "upk",
    organiserName: "",
    audience: "all",
    religions: [],
    studyProgramIds: [],
    isRequired: true,
    byFloorCommanders: false,
    allowsMenstruation: false,
    allowsGhusl: false,
    lateTypeId: null,
    absentTypeId: null,
    daysOff: [],
    rundown: [{ time: "", activity: "" }],
  };
}

/** A form opened for a change holds what the activity holds now. */
export function changeStart(activity: ActivityRow): FormStart {
  const pattern = activity.pattern === "once" ? "daily" : activity.pattern;
  return {
    name: activity.name,
    category: activity.category,
    location: activity.location,
    pattern,
    weekdays: activity.weekdays,
    monthDay: activity.monthDay ?? 1,
    startsOn: activity.startsOn,
    endsOn: activity.endsOn ?? "",
    day: activity.startsOn,
    startTime: activity.startTime,
    endTime: activity.endTime,
    otherHours: activity.otherHours,
    organiser: activity.organiser,
    organiserName: activity.organiserName,
    audience: activity.audience,
    religions: activity.religions,
    studyProgramIds: activity.studyProgramIds,
    isRequired: activity.isRequired,
    byFloorCommanders: activity.byFloorCommanders,
    allowsMenstruation: activity.allowsMenstruation,
    allowsGhusl: activity.allowsGhusl,
    lateTypeId: activity.lateTypeId,
    absentTypeId: activity.absentTypeId,
    daysOff: activity.daysOff,
    rundown: activity.rundown,
  };
}
