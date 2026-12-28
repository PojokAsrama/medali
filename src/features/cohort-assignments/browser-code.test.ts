import { describe, expect, it } from "vitest";
import { browserFilesIn, databaseCodeReachedFrom } from "@/ui/browser-code";

const FOLDER = "src/features/cohort-assignments";

const browserFiles = browserFilesIn(FOLDER);

describe("the screen parts of Penetapan angkatan baru that run in the browser", () => {
  it("are found: the choice of a way to form the groups, the upload of a groups file, the groups of the classes, the choices of the groups to form anew, of a mentor and of a group, the buttons that add, rename and delete a group, the choice of a member to add, fill the mentors and cancel, the forms that fix, the box a change is made in, and the one save at a time", () => {
    expect(browserFiles.sort()).toEqual([
      `${FOLDER}/add-group-button.tsx`,
      `${FOLDER}/add-member-select.tsx`,
      `${FOLDER}/cancel-button.tsx`,
      `${FOLDER}/class-groups-form.tsx`,
      `${FOLDER}/delete-group-button.tsx`,
      `${FOLDER}/dialog-save.tsx`,
      `${FOLDER}/fill-mentors-button.tsx`,
      `${FOLDER}/fixing-form.tsx`,
      `${FOLDER}/forming-choice.tsx`,
      `${FOLDER}/group-file-upload.tsx`,
      `${FOLDER}/mentor-select.tsx`,
      `${FOLDER}/move-select.tsx`,
      `${FOLDER}/old-groups-form.tsx`,
      `${FOLDER}/one-save.tsx`,
      `${FOLDER}/regroup-fixing-form.tsx`,
      `${FOLDER}/rename-group-button.tsx`,
    ]);
  });

  it.each(browserFiles)("%s takes no database code along", (path) => {
    expect(databaseCodeReachedFrom(path)).toEqual([]);
  });

  it("finds the database library where a file takes it", () => {
    const reads = `${FOLDER}/cohort-list.ts`;

    expect(databaseCodeReachedFrom(reads)).toContain(
      `${reads} takes drizzle-orm`,
    );
  });

  it("finds the table definitions that are taken by way of another file", () => {
    expect(databaseCodeReachedFrom(`${FOLDER}/fix-assignment.ts`)).toContain(
      "src/db/schema.ts takes drizzle-orm",
    );
  });
});
