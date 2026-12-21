import ownValue from "../helpers/own-value.helper";
import type {
  Answer,
  AnswerValue,
  CellValue,
  Field,
  PrefilledAnswers,
  TableField,
  TableRow,
} from "../types/model";
import checkAnswer from "./check-answer";

/** A table's earlier rows under its columns now, and whether every filled cell came along. */
const carryRows = (
  field: TableField,
  rows: readonly TableRow[],
  previousField: Field | undefined
): { rows: TableRow[]; whole: boolean } => {
  const earlier =
    previousField?.kind === "table" ? previousField.columns : field.columns;
  let whole = true;
  const carried = rows.map((row) => {
    const next: Record<string, CellValue | null> = {};
    for (const [code, cell] of Object.entries(row)) {
      if (cell === null) continue;
      const column = field.columns.find((each) => each.code === code);
      const kind = earlier.find((each) => each.code === code)?.kind;
      const checked =
        column !== undefined && column.kind === kind
          ? checkAnswer(column, cell)
          : null;
      if (checked?.ok === true) next[code] = checked.value as CellValue;
      else whole = false;
    }
    return next;
  });
  return { rows: carried, whole };
};

/**
 * An earlier response's answers as a new response on `fields` starts with ("Aynısını kullan"):
 * each one whose field is still there with the same type and still takes the value. A photo and a
 * signature are never carried over, nor are notes. `previousFields` (the earlier response's
 * revision) tells a table column whose type changed since. It writes nothing: a screen shows the
 * answers and saves what the user leaves.
 */
const prefillAnswers = (
  fields: readonly Field[],
  previous: Readonly<Record<string, Answer>>,
  previousFields: readonly Field[] = []
): PrefilledAnswers => {
  const answers: Record<string, AnswerValue> = {};
  const skipped: string[] = [];
  for (const field of fields) {
    const { code } = field;
    const earlier = ownValue(previous, code);
    if (earlier === undefined) continue;
    if (
      earlier.kind !== field.kind ||
      field.kind === "photo" ||
      field.kind === "signature"
    ) {
      skipped.push(code);
      continue;
    }
    const { rows, whole } =
      field.kind === "table"
        ? carryRows(
            field,
            earlier.value as readonly TableRow[],
            previousFields.find((each) => each.code === code)
          )
        : { rows: null, whole: true };
    const checked = checkAnswer(field, rows ?? earlier.value);
    const isCarried = checked.ok && checked.value !== null;
    if (isCarried) answers[code] = checked.value;
    if (!isCarried || !whole) skipped.push(code);
  }
  return { answers, skipped };
};

export default prefillAnswers;
