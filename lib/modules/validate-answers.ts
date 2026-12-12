import type { FieldIssue } from "@handijitcom/data";

import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import isPlainObject from "../helpers/is-plain-object.helper";
import ownValue from "../helpers/own-value.helper";
import type { Answer, AnswerValue, Field, Validation } from "../types/model";
import fillText from "./fill-text";
import isAnswered from "./is-answered";

/** An answer's value, whether given as an `Answer` or as the value alone. */
const valueOf = (
  answer: Answer | AnswerValue | null | undefined
): AnswerValue | null => {
  if (answer === null || answer === undefined) return null;
  if (isPlainObject(answer) && "fieldCode" in answer && "kind" in answer)
    return (answer as Answer).value;
  return answer as AnswerValue;
};

/**
 * Whether every required field is answered (engine servis `forms.missingRequired`: a work order
 * is not completed while a required form field is empty). Takes the answers by code, as
 * `Answer`s (a response's) or as values (a screen's, before saving). The issues name each field
 * as `answers.<code>`, for a form.
 */
const validateAnswers = (
  fields: readonly Field[],
  answers: Readonly<Record<string, Answer | AnswerValue | null | undefined>>,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS
): Validation => {
  const missing = fields
    .filter((field) => field.required)
    .filter((field) => !isAnswered(valueOf(ownValue(answers, field.code))))
    .map((field) => ({ code: field.code, label: field.label }));
  const issues: FieldIssue[] = missing.map((field) => ({
    field: `answers.${field.code}`,
    message: fillText(texts.answers.required, { label: field.label }),
  }));
  return { ok: missing.length === 0, missing, issues };
};

export default validateAnswers;
