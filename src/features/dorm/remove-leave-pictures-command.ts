import { runGuardedCommand } from "@/db/run-guarded-command";
import { fileStorage } from "@/files/file-storage";
import { removeDueLeavePictures } from "./remove-leave-pictures";

// Run at each start of the campus server package, after its database
// and its place for files are ready.
runGuardedCommand((db) => removeDueLeavePictures(db, fileStorage()));
