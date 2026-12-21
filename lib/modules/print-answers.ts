import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import answerValue from "../helpers/answer-value.helper";
import isNumericKind from "../helpers/is-numeric-kind.helper";
import ownValue from "../helpers/own-value.helper";
import type {
  Answer,
  AnswerValue,
  Field,
  PrintedAnswer,
  TableRow,
} from "../types/model";
import answerText, { rowTexts } from "./answer-text";
import isAnswered from "./is-answered";

/**
 * A form's answers as a printout lists them, in the fields' order: each field's label and its
 * value in words, "–" for a field left unanswered (a question nobody asked is never printed as
 * answered), a table with its columns and rows. Photos and signatures print as images from where
 * the program keeps them, not here.
 */
const printAnswers = (
  fields: readonly Field[],
  answers: Readonly<Record<string, Answer | AnswerValue | null | undefined>>,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS
): PrintedAnswer[] =>
  fields
    .filter((field) => field.kind !== "photo" && field.kind !== "signature")
    .map((field) => {
      const given = answerValue(ownValue(answers, field.code));
      const value = isAnswered(given) ? given : null;
      return {
        code: field.code,
        label: field.label,
        section: field.section,
        value:
          value === null
            ? texts.display.empty
            : answerText(field, value, texts),
        table:
          field.kind === "table"
            ? {
                columns: field.columns.map((column) => ({
                  code: column.code,
                  label: column.label,
                  isNumeric: isNumericKind(column.kind),
                })),
                rows: rowTexts(
                  field,
                  (value ?? []) as readonly TableRow[],
                  texts
                ),
              }
            : null,
      };
    });

export default printAnswers;
