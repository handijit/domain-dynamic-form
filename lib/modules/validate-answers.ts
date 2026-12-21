import type { FieldIssue } from "@handijitcom/data";

import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import answerValue from "../helpers/answer-value.helper";
import ownValue from "../helpers/own-value.helper";
import type {
  Answer,
  AnswerValue,
  Field,
  TableField,
  TableRow,
  Validation,
} from "../types/model";
import fillText from "./fill-text";
import isAnswered from "./is-answered";

/** The empty required cells of a table's rows; a blank row, which a save drops, has none. */
const emptyCells = (
  field: TableField,
  rows: readonly TableRow[],
  texts: DynamicFormTexts
): FieldIssue[] =>
  rows.flatMap((row, index) =>
    !isAnswered([row])
      ? []
      : field.columns
          .filter(
            (column) =>
              column.required && !isAnswered(ownValue(row, column.code) ?? null)
          )
          .map((column) => ({
            field: `answers.${field.code}.${String(index)}.${column.code}`,
            message: fillText(texts.answers.row, {
              row: index + 1,
              message: fillText(texts.answers.required, {
                label: column.label,
              }),
            }),
          }))
  );

/**
 * Whether every required field is answered (engine servis `forms.missingRequired`: a work order
 * is not completed while a required form field is empty), and every required column in each row of
 * a table, required itself or not. Takes the answers by code, as `Answer`s (a response's) or as
 * values (a screen's, before saving). The issues name each field as `answers.<code>`, a cell as
 * `answers.<code>.<row>.<column>`, for a form.
 */
const validateAnswers = (
  fields: readonly Field[],
  answers: Readonly<Record<string, Answer | AnswerValue | null | undefined>>,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS
): Validation => {
  const missing: { code: string; label: string }[] = [];
  const issues: FieldIssue[] = [];
  for (const field of fields) {
    const value = answerValue(ownValue(answers, field.code));
    let found: FieldIssue[] = [];
    if (!isAnswered(value)) {
      if (field.required)
        found = [
          {
            field: `answers.${field.code}`,
            message: fillText(texts.answers.required, { label: field.label }),
          },
        ];
    } else if (field.kind === "table")
      found = emptyCells(field, value as readonly TableRow[], texts);
    if (found.length === 0) continue;
    missing.push({ code: field.code, label: field.label });
    issues.push(...found);
  }
  return { ok: missing.length === 0, missing, issues };
};

export default validateAnswers;
