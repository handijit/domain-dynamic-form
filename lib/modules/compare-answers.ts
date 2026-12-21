import isNumericKind from "../helpers/is-numeric-kind.helper";
import ownValue from "../helpers/own-value.helper";
import type {
  Answer,
  AnswerValue,
  CellComparison,
  Field,
  FieldComparison,
  FieldKind,
  RowComparison,
  TableColumn,
  TableField,
  TableRow,
} from "../types/model";
import sameValue from "./same-value";

/** Whether two values of one field or column differ, and by how much. */
const difference = (
  kind: FieldKind,
  now: AnswerValue | null,
  before: AnswerValue | null,
  comparable: boolean
): { changed: boolean; delta: number | null } => {
  if (!comparable) return { changed: false, delta: null };
  if (now === null || before === null)
    return { changed: now !== before, delta: null };
  // Two safe integers far apart can differ by more than a double holds exactly.
  const delta = isNumericKind(kind)
    ? (now as number) - (before as number)
    : null;
  return {
    changed: !sameValue(now, before),
    delta: delta !== null && Number.isSafeInteger(delta) ? delta : null,
  };
};

/** The table's rows now, each beside the earlier row its first column pairs it with. */
const compareRows = (
  field: TableField,
  now: readonly TableRow[],
  before: readonly TableRow[],
  previousField: Field | undefined
): RowComparison[] => {
  // The earlier types of the columns, when the earlier revision is known.
  const kinds =
    previousField?.kind === "table"
      ? new Map(
          previousField.columns.map((column) => [column.code, column.kind])
        )
      : null;
  const nameOf = (row: TableRow): string => {
    const first = (field.columns[0] as TableColumn).code;
    return JSON.stringify(ownValue(row, first) ?? null);
  };
  const pair = (
    current: TableRow | null,
    previous: TableRow | null
  ): RowComparison => {
    const cells = field.columns.map((column): CellComparison => {
      const { code, label, kind } = column;
      const cell = ownValue(current, code) ?? null;
      const earlier = ownValue(previous, code) ?? null;
      const comparable =
        earlier === null || kinds === null || kinds.get(code) === kind;
      return {
        code,
        label,
        kind,
        current: cell,
        previous: earlier,
        comparable,
        ...difference(kind, cell, earlier, comparable),
      };
    });
    const change =
      previous === null
        ? "added"
        : current === null
          ? "removed"
          : cells.some((cell) => cell.changed)
            ? "changed"
            : "same";
    return { change, current, previous, cells };
  };
  const left = [...before];
  const paired = now.map((row) => {
    const name = nameOf(row);
    const at = left.findIndex((earlier) => nameOf(earlier) === name);
    return pair(row, at === -1 ? null : (left.splice(at, 1)[0] as TableRow));
  });
  return [...paired, ...left.map((row) => pair(null, row))];
};

/**
 * Each field of `fields` (the current response's revision), its current answer beside the
 * previous response's answer under the same code: whether it changed and, for numbers,
 * measurements and scales, by how much (current minus previous). An answer given to a field of
 * another type under the same code (a revision changed it) is not comparable. A table's `rows` are
 * compared one by one; `previousFields` (the previous response's revision) tells a column whose
 * type changed since, without it every column is taken as it is now.
 */
const compareAnswers = (
  fields: readonly Field[],
  current: Readonly<Record<string, Answer>>,
  previous: Readonly<Record<string, Answer>> | null,
  previousFields: readonly Field[] = []
): FieldComparison[] =>
  fields.map((field) => {
    const now = ownValue(current, field.code) ?? null;
    const before = ownValue(previous, field.code) ?? null;
    const comparable = before === null || before.kind === field.kind;
    return {
      code: field.code,
      label: field.label,
      kind: field.kind,
      current: now,
      previous: before,
      comparable,
      ...difference(
        field.kind,
        now?.value ?? null,
        before?.value ?? null,
        comparable
      ),
      rows:
        field.kind === "table" && comparable
          ? compareRows(
              field,
              (now?.value ?? []) as readonly TableRow[],
              (before?.value ?? []) as readonly TableRow[],
              previousFields.find((earlier) => earlier.code === field.code)
            )
          : null,
    };
  });

export default compareAnswers;
