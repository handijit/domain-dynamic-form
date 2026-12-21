import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import ownValue from "../helpers/own-value.helper";
import type {
  AnswerValue,
  Field,
  Signature,
  TableField,
  TableRow,
} from "../types/model";
import formatNumber from "./format-number";

/** A table's rows in words: a text per column, empty for an empty cell. */
const rowTexts = (
  field: TableField,
  rows: readonly TableRow[],
  texts: DynamicFormTexts
): string[][] =>
  rows.map((row) =>
    field.columns.map((column) => {
      const cell = ownValue(row, column.code) ?? null;
      return cell === null ? "" : answerText(column, cell, texts);
    })
  );

/**
 * A kept answer in words: a yes or no, the options chosen by their labels, a number with its
 * unit, a scale's number, a text, a signature's signer, a table's rows on one line; empty for
 * photos, which are images.
 */
function answerText(
  field: Field,
  value: AnswerValue,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS
): string {
  const { listSeparator } = texts.common;
  switch (field.kind) {
    case "yes_no":
      return value === true ? texts.display.yes : texts.display.no;
    case "choice":
      return (typeof value === "string" ? [value] : (value as string[]))
        .map(
          (code) =>
            field.options.find((option) => option.code === code)?.label ?? code
        )
        .join(listSeparator);
    case "number":
    case "measurement": {
      const number = formatNumber(value as number);
      return field.unit === "" ? number : `${number} ${field.unit}`;
    }
    case "scale":
      return String(value);
    case "text":
      return value as string;
    case "signature":
      return (value as Signature).signer;
    case "photo":
      return "";
    case "table":
      return rowTexts(field, value as readonly TableRow[], texts)
        .map((row) => row.filter((cell) => cell !== "").join(listSeparator))
        .join(texts.display.rowSeparator);
  }
}

export { rowTexts };
export default answerText;
