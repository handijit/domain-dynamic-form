import { withUnit } from "@handijitcom/domain-dynamic-form";
import { describe, expect, test } from "vitest";

describe("withUnit", () => {
  test.each([
    ["12,5", "ppm", "12,5 ppm"],
    ["9,4", "%", "%9,4"],
    ["-1,2", "%", "-%1,2"],
    ["+1,2", "%", "+%1,2"],
    ["-1,2", "g", "-1,2 g"],
    ["7", "", "7"],
    ["7", undefined, "7"],
  ])("should write %s with the unit %s as %s", (number, unit, words) => {
    expect(withUnit(number, unit)).toBe(words);
  });
});
