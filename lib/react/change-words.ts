import {
  answerText,
  fillText,
  formatNumber,
} from "@handijitcom/domain-dynamic-form";
import type {
  AnswerValue,
  DynamicFormTexts,
  Field,
  FieldComparison,
  RowComparison,
  TableField,
  TableRow,
} from "@handijitcom/domain-dynamic-form";

/** A value in words, "–" for none. */
const wordsOf = (
  field: Field,
  value: AnswerValue | null,
  texts: DynamicFormTexts
): string =>
  value === null ? texts.display.empty : answerText(field, value, texts);

/** A table's row on one line. */
const rowWords = (
  field: TableField,
  row: TableRow,
  texts: DynamicFormTexts
): string => answerText(field, [row], texts);

/**
 * What became of one row, in words: "Eklendi: 8.3, 40 g", "Değişti: 7.1, 40 g (Gram: 30 g → 40 g)".
 * A removed row is told with the columns it was filled on (`before`), which may not be today's.
 */
const rowChange = (
  field: TableField,
  before: TableField,
  row: RowComparison,
  texts: DynamicFormTexts
): string | null => {
  if (row.current === null)
    return fillText(texts.fill.rowRemoved, {
      row: rowWords(before, row.previous as TableRow, texts),
    });
  const words = rowWords(field, row.current, texts);
  if (row.change === "added")
    return fillText(texts.fill.rowAdded, { row: words });
  if (row.change === "same") return null;
  const cells = row.cells
    .map((cell, index) => ({
      cell,
      column: field.columns[index] as TableField["columns"][number],
    }))
    .filter(({ cell }) => cell.changed)
    .map(({ cell, column }) =>
      fillText(texts.fill.cellChanged, {
        column: cell.label,
        previous: wordsOf(column, cell.previous, texts),
        current: wordsOf(column, cell.current, texts),
      })
    );
  return fillText(texts.fill.rowChanged, {
    row: words,
    cells: cells.join(texts.display.rowSeparator),
  });
};

/** The table field of that code among an earlier response's fields, or the one of today. */
const tableBefore = (
  field: TableField,
  fields: readonly Field[]
): TableField => {
  const before = fields.find(({ code }) => code === field.code);
  return before?.kind === "table" ? before : field;
};

/** What became of the rows since the earlier response, a line each; an unchanged row has none. */
const rowChanges = (
  field: TableField,
  olderFields: readonly Field[],
  rows: readonly RowComparison[],
  texts: DynamicFormTexts
): string[] => {
  const before = tableBefore(field, olderFields);
  return rows
    .map((row) => rowChange(field, before, row, texts))
    .filter((line) => line !== null);
};

/** By how much a number moved, with its sign and unit: "+10 g"; empty when it did not. */
const deltaWords = (field: Field, { delta }: FieldComparison): string => {
  if (delta === null || delta === 0) return "";
  const number = field.kind === "scale" ? String(delta) : formatNumber(delta);
  const unit = "unit" in field && field.unit !== "" ? ` ${field.unit}` : "";
  return `${delta > 0 ? "+" : ""}${number}${unit}`;
};

export { deltaWords, rowChange, rowChanges, rowWords, tableBefore, wordsOf };
