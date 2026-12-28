import { describe, expect, it } from "vitest";
import { floorsOf, responsibleStaff } from "./damage-responsible";

const ANI = { studentId: "ani", name: "Ani", floor: 2 };
const BEA = { studentId: "bea", name: "Bea", floor: 3 };
const CIA = { studentId: "cia", name: "Cia", floor: null };
const STAFF = [ANI, BEA, CIA];

describe("responsibleStaff", () => {
  it("is the staff whose own room is on the floor", () => {
    expect(responsibleStaff({ floor: 2, receiverId: null }, STAFF)).toEqual([
      ANI,
    ]);
  });

  it("is all staff of the dorm for a floor with none", () => {
    expect(responsibleStaff({ floor: 5, receiverId: null }, STAFF)).toEqual(
      STAFF,
    );
  });

  it("is the receiver of an outside report", () => {
    expect(responsibleStaff({ floor: null, receiverId: "bea" }, STAFF)).toEqual(
      [BEA],
    );
  });

  it("is all staff once the receiver no longer holds the role", () => {
    expect(
      responsibleStaff({ floor: null, receiverId: "dewi" }, STAFF),
    ).toEqual(STAFF);
  });
});

describe("floorsOf", () => {
  it("holds the own floor and every floor without staff", () => {
    expect(floorsOf("ani", STAFF)).toEqual([1, 2, 4, 5, 6, 7, 8]);
  });

  it("holds only floors without staff for staff without a room", () => {
    expect(floorsOf("cia", STAFF)).toEqual([1, 4, 5, 6, 7, 8]);
  });
});
