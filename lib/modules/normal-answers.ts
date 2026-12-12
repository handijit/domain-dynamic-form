import type { AnswerValue, Field } from "../types/model";
import normalValue from "./normal-value";

/** The normal answers of a field list, by code (`normalValue`), for a quick entry screen. */
const normalAnswers = (
  fields: readonly Field[]
): Record<string, AnswerValue> => {
  const answers: Record<string, AnswerValue> = {};
  for (const field of fields) {
    const value = normalValue(field);
    if (value !== undefined) answers[field.code] = value;
  }
  return answers;
};

export default normalAnswers;
