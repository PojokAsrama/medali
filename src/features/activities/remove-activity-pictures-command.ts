import { runGuardedCommand } from "@/db/run-guarded-command";
import { fileStorage } from "@/files/file-storage";
import { removeDueActivityPictures } from "./remove-activity-pictures";

// Run at each start of the campus server package, after its database
// and its place for files are ready.
runGuardedCommand((db) =>
  removeDueActivityPictures(db, fileStorage(), new Date()),
);
