import type { Qty4 } from "@handijitcom/decimal";

import { answerNormal, checkFields } from "../../lib/index";
import type { Answer, AnswerValue, Field } from "../../lib/index";
import type { PastResponse } from "../../lib/react";

/** A number as a form keeps it: `q(12.5)` is `125000`. */
const q = (value: number): Qty4 => Math.round(value * 10_000) as Qty4;

/** Fields as a revision keeps them. */
const fieldsOf = (...inputs: unknown[]): Field[] => {
  const { fields, issues } = checkFields(inputs);
  if (issues.length > 0) throw new Error(JSON.stringify(issues));
  return fields;
};

/** The answers a response would hold for those values. */
const answersOf = (
  fields: readonly Field[],
  values: Readonly<Record<string, unknown>>,
  notes: Readonly<Record<string, string>> = {}
): Record<string, Answer> =>
  Object.fromEntries(
    fields
      .filter(({ code }) => Object.hasOwn(values, code))
      .map((field) => [
        field.code,
        {
          fieldCode: field.code,
          kind: field.kind,
          value: values[field.code] as AnswerValue,
          normal: answerNormal(field, values[field.code] as AnswerValue),
          note: notes[field.code] ?? "",
        },
      ])
  );

const past = (
  id: string,
  day: string,
  fields: readonly Field[],
  values: Readonly<Record<string, unknown>>
): PastResponse => ({
  id,
  filledAt: `${day}T09:00:00.000Z`,
  fields,
  answers: answersOf(fields, values),
});

export { answersOf, fieldsOf, past, q };
