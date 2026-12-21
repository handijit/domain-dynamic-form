import { fillText, isAnswered } from "@handijitcom/domain-dynamic-form";
import type {
  AnswerValue,
  CellValue,
  DynamicFormTexts,
  TableField,
  TableRow,
} from "@handijitcom/domain-dynamic-form";
import {
  Button,
  DataTable,
  IconButton,
  isOneLineField,
  UISize,
  UIVariant,
} from "@handijitcom/ui";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { PlusLg, Trash } from "react-bootstrap-icons";

import { own } from "./own";
import type { FormFillState } from "./use-form-fill";
import { ValueControl } from "./value-control";

type TableInputProps = {
  field: TableField;
  form: FormFillState;
  texts: DynamicFormTexts;
  isDisabled: boolean;
  /** What ui's `Field` gives its control. */
  aria: {
    id: string;
    "aria-invalid"?: boolean | undefined;
    "aria-describedby"?: string | undefined;
  };
};

/** What the keyboard goes to: a cell, a row's delete button, or the add button. */
const TARGETS = "input, button, textarea, [tabindex='0']";

/**
 * A table field's rows, each cell its column's control. Enter goes to the row below (a new one
 * under the last, in its first column), ↑ and ↓ between the rows of a column, Tab through the
 * cells and each row's delete button. A refusal stands under its cell.
 */
const TableInput = ({
  field,
  form,
  texts,
  isDisabled,
  aria,
}: TableInputProps): ReactElement => {
  const { code, columns, maxRows } = field;
  const rows = (own(form.values, code) ?? []) as readonly TableRow[];
  const root = useRef<HTMLDivElement>(null);
  /** The cell to focus once it is drawn. */
  const next = useRef<string | null>(null);
  // A row's React key stays with it when one above it goes, so a box keeps the text typed in it.
  const [keys, setKeys] = useState<{ ids: readonly number[]; last: number }>({
    ids: [],
    last: 0,
  });
  let { ids, last } = keys;
  if (ids.length !== rows.length) {
    // Rows set from outside (the previous answers, blank rows dropped on a save).
    ids = rows.map((_, index) => last + index + 1);
    last += rows.length;
    setKeys({ ids, last });
  }

  const focusOn = (target: string): void => {
    root.current
      ?.querySelector(`[data-form-cell="${target}"]`)
      ?.querySelector<HTMLElement>(TARGETS)
      ?.focus();
  };
  useEffect(() => {
    if (next.current === null) return;
    focusOn(next.current);
    next.current = null;
  });

  const setRows = (
    changed: readonly TableRow[],
    kept: readonly number[]
  ): void => {
    setKeys({ ids: kept, last: Math.max(last, ...kept) });
    form.setValue(code, changed.length === 0 ? null : changed);
  };
  const isFull = rows.length >= maxRows;
  const addRow = (): void => {
    next.current = `${String(rows.length)}:0`;
    setRows([...rows, {}], [...ids, last + 1]);
  };
  const removeRow = (index: number): void => {
    // The focus stays in the table: the row that took its place, else the one above, else "add".
    const left = rows.length - 1;
    next.current =
      left === 0 ? "add" : `${String(Math.min(index, left - 1))}:remove`;
    setRows(rows.toSpliced(index, 1), ids.toSpliced(index, 1));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step =
      event.key === "Enter" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowUp"
          ? -1
          : 0;
    if (
      step === 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      !isOneLineField(event.target)
    )
      return;
    const cell = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-form-cell]"
    ) as HTMLElement;
    // Enter in a cell never saves the form around it.
    event.preventDefault();
    const [row, column] = (cell.dataset.formCell as string).split(":");
    const to = Number(row) + step;
    if (to >= 0 && to < rows.length)
      focusOn(`${String(to)}:${column as string}`);
    else if (
      event.key === "Enter" &&
      !isFull &&
      isAnswered([rows[rows.length - 1] as TableRow])
    )
      addRow();
  };

  const setCell = (
    index: number,
    column: string,
    value: AnswerValue | null
  ): void =>
    form.setValue(
      code,
      rows.with(index, {
        ...(rows[index] as TableRow),
        [column]: value as CellValue | null,
      }),
      `${code}.${String(index)}.${column}`
    );

  return (
    <div
      ref={root}
      id={aria.id}
      role="group"
      aria-label={field.label}
      aria-describedby={aria["aria-describedby"]}
      data-invalid={aria["aria-invalid"] === true ? "" : undefined}
      className="hd-form-table"
      onKeyDown={onKeyDown}
    >
      {rows.length === 0 ? (
        <p className="hd-form-table__empty">{texts.fill.noRows}</p>
      ) : (
        <DataTable<number>
          label={field.label}
          density="compact"
          rows={ids}
          getRowKey={String}
          columns={[
            ...columns.map((column) => ({
              key: column.code,
              label: column.required ? `${column.label} *` : column.label,
              title: column.label,
              render: (_: number, index: number): ReactElement => {
                const path = `${code}.${String(index)}.${column.code}`;
                const id = `${aria.id}-${String(index)}-${column.code}`;
                const error = own(form.errors, path);
                const value = own(
                  rows[index] as Readonly<Record<string, CellValue | null>>,
                  column.code
                );
                return (
                  <div
                    className="hd-form-table__cell"
                    data-form-cell={`${String(index)}:${String(columns.indexOf(column))}`}
                  >
                    <ValueControl
                      field={column}
                      path={path}
                      value={value}
                      onChange={(changed) =>
                        setCell(index, column.code, changed)
                      }
                      onLeave={(text) => form.leave(column, path, value, text)}
                      texts={texts}
                      name={fillText(texts.fill.cell, {
                        column: column.label,
                        row: index + 1,
                      })}
                      isCell
                      isDisabled={isDisabled}
                      aria={{
                        id,
                        "aria-invalid": error !== null,
                        "aria-describedby":
                          error === null ? undefined : `${id}-error`,
                      }}
                    />
                    {error !== null && (
                      <p
                        id={`${id}-error`}
                        role="alert"
                        className="hd-form-table__error"
                      >
                        {error}
                      </p>
                    )}
                  </div>
                );
              },
            })),
            {
              key: "remove",
              srLabel: texts.fill.rowActions,
              align: "end" as const,
              render: (_: number, index: number): ReactElement => (
                <div data-form-cell={`${String(index)}:remove`}>
                  <IconButton
                    icon={<Trash />}
                    size="sm"
                    label={fillText(texts.fill.removeRow, { row: index + 1 })}
                    disabled={isDisabled}
                    onClick={() => removeRow(index)}
                  />
                </div>
              ),
            },
          ]}
        />
      )}
      <div data-form-cell="add">
        <Button
          type="button"
          variant={UIVariant.SECONDARY}
          size={UISize.SMALL}
          startIcon={<PlusLg />}
          disabled={isDisabled || isFull}
          {...(isFull
            ? {
                disabledReason: fillText(texts.fill.rowsFull, { max: maxRows }),
              }
            : {})}
          onClick={addRow}
        >
          {texts.fill.addRow}
        </Button>
      </div>
    </div>
  );
};

export { TableInput };
