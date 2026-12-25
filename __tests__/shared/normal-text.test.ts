import { expect, test } from "vitest";

import { checkFields, normalText } from "../../lib/index";
import type { Field } from "../../lib/index";
import { sampleFields, sampleTable } from "../../lib/testing";
import { q } from "../support/responses";

const one = (input: unknown): Field => checkFields([input]).fields[0] as Field;
const band = (limits: object) =>
  normalText(
    one({
      kind: "measurement",
      code: "co",
      label: "CO",
      unit: "ppm",
      decimals: 1,
      ...limits,
    })
  );

test("says a field's normal in words", () => {
  const { fields } = checkFields([...sampleFields(), sampleTable()]);
  expect(fields.map((field) => normalText(field))).toEqual([
    "Hayır",
    "Uygun",
    "",
    "2 – 2,6 bar",
    "",
    "",
    "",
    "",
    "",
  ]);
  expect(band({ lower: q(8.5) })).toBe("≥ 8,5 ppm");
  expect(band({ lower: q(8.5), upper: q(10.5), unit: "%" })).toBe(
    "%8,5 – %10,5"
  );
  expect(band({ lower: q(90), unit: "%" })).toBe("≥ %90");
  expect(band({ upper: q(100) })).toBe("≤ 100 ppm");
  expect(
    normalText({
      ...one({ kind: "measurement", code: "x", label: "X", lower: 0 }),
      lower: null,
    } as Field)
  ).toBe("");
  expect(normalText(one({ kind: "yes_no", code: "a", label: "A" }))).toBe("");
  expect(
    normalText(
      one({
        kind: "scale",
        code: "s",
        label: "S",
        min: 1,
        max: 5,
        normalFrom: 3,
      })
    )
  ).toBe("≥ 3");
});
