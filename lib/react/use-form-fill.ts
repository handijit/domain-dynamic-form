import type { FieldIssue } from "@handijitcom/data";
import {
  answerNormal,
  checkAnswer,
  compareAnswers,
  fillText,
  isAnswered,
  normalAnswers,
  prefillAnswers,
  sameValue,
  validateAnswers,
} from "@handijitcom/domain-dynamic-form";
import type {
  Answer,
  AnswerValue,
  DynamicFormTexts,
  Field,
  FieldComparison,
  TableRow,
} from "@handijitcom/domain-dynamic-form";
import { useMemo, useRef, useState } from "react";
import type { RefObject } from "react";

import { own } from "./own";
import { useDynamicFormTexts } from "./texts-context";

/**
 * An earlier response: a `forms.response.previous` row as it is, or a `ResponseDetail` with its
 * `revision.fields`.
 */
type PastResponse = {
  readonly id: string;
  /** When it was filled, an ISO 8601 instant. */
  readonly filledAt: string;
  /** The fields it was filled on (its own revision's). */
  readonly fields: readonly Field[];
  readonly answers: Readonly<Record<string, Answer>>;
};

/** Every field's value by code, null for one left empty: what a save sends. */
type FilledValues = Readonly<Record<string, AnswerValue | null>>;

/** Options of `useFormFill`. */
type FormFillOptions = {
  /** The revision's fields. Read with the form; give another form its own React key. */
  readonly fields: readonly Field[];
  /** The response being edited; left out for a new one. */
  readonly answers?: Readonly<Record<string, Answer>>;
  /** The last response about the same record, for "Aynısını kullan" and the hints. */
  readonly previous?: PastResponse | null;
  /**
   * What a new form opens with: nothing (default), each field's one normal answer (quick entry),
   * or the previous response's answers. With `answers` nothing is filled in; `previous` then says
   * they were carried over from it, so what differs is marked.
   */
  readonly start?: "empty" | "normal" | "previous";
};

/** A form being filled: its values, its errors and what a screen does with them. */
type FormFillState = {
  readonly fields: readonly Field[];
  readonly values: FilledValues;
  /** The sentences by path: `<code>`, or `<code>.<row>.<column>` for a table's cell. */
  readonly errors: Readonly<Record<string, string>>;
  /** Whether anything differs from what the form opened with. */
  readonly isDirty: boolean;
  readonly previous: PastResponse | null;
  /** Whether the previous answers were carried over. */
  readonly isCarried: boolean;
  /** The labels of the fields whose earlier answer was not carried over whole. */
  readonly skipped: readonly string[];
  /** Whether the carrying can be taken back: nothing was changed since. */
  readonly canUndo: boolean;
  /**
   * Once the previous answers are carried over: every field that now differs from them (a program
   * may ask a reason for the change); empty otherwise.
   */
  readonly changes: readonly FieldComparison[];
  /** Sets a field's value (null clears it); `path` names the one cell edited in a table. */
  readonly setValue: (
    code: string,
    value: AnswerValue | null,
    path?: string
  ) => void;
  /** "Aynısını kullan": the previous answers that still fit, over what is there. */
  readonly takePrevious: () => void;
  readonly undoPrevious: () => void;
  /** What leaving a control does: a value the field refuses is said at once. */
  readonly leave: (
    field: Field,
    path: string,
    value: AnswerValue | null,
    text: string
  ) => void;
  /**
   * Reads the form for a save: the values, or null with every refusal under its field and the
   * focus on the first. A draft may leave required fields empty (`isComplete: false`).
   */
  readonly check: (options?: {
    readonly isComplete?: boolean;
  }) => FilledValues | null;
  /** Puts a refused save's issues (`ServiceError.fields`) under their fields; answers the rest. */
  readonly applyIssues: (issues: readonly FieldIssue[]) => FieldIssue[];
  /** Grows with each refusal; `FormFill` moves the focus on it. */
  readonly refusals: number;
  /** The element `FormFill` draws the fields in. */
  readonly rootRef: RefObject<HTMLDivElement | null>;
};

type Inner = {
  readonly values: FilledValues;
  readonly errors: Readonly<Record<string, string>>;
  readonly isCarried: boolean;
  readonly skipped: readonly string[];
  /** The values before "Aynısını kullan" and right after it. */
  readonly undo: {
    readonly before: FilledValues;
    readonly after: FilledValues;
  } | null;
  readonly refusals: number;
};

const ANSWERS = "answers.";

/** The values without a table's blank rows, which a save drops: a row's number then stands. */
const withoutBlankRows = (
  fields: readonly Field[],
  values: FilledValues
): FilledValues => {
  const tidy: Record<string, AnswerValue | null> = { ...values };
  for (const { code, kind } of fields) {
    const rows = own(values, code);
    if (kind === "table" && rows !== null)
      tidy[code] = (rows as readonly TableRow[]).filter((row) =>
        isAnswered([row])
      );
  }
  return tidy;
};

/** The values as answers, for a comparison. */
const toAnswers = (
  fields: readonly Field[],
  values: FilledValues
): Record<string, Answer> => {
  const answers: Record<string, Answer> = {};
  for (const field of fields) {
    const value = own(values, field.code);
    if (value === null || !isAnswered(value)) continue;
    answers[field.code] = {
      fieldCode: field.code,
      kind: field.kind,
      value,
      normal: answerNormal(field, value),
      note: "",
    };
  }
  return answers;
};

/** Whether two states of a form hold the same answers; a blank one is no answer. */
const holdSame = (
  fields: readonly Field[],
  a: FilledValues,
  b: FilledValues
): boolean =>
  fields.every(({ code }) => {
    const x = own(a, code);
    const y = own(b, code);
    const hasX = x !== null && isAnswered(x);
    const hasY = y !== null && isAnswered(y);
    return hasX && hasY ? sameValue(x, y) : hasX === hasY;
  });

/** A cell's sentence without its "2. satır:": it stands in the cell. */
const inPlace = (
  path: string,
  message: string,
  texts: DynamicFormTexts
): string => {
  const row = path.split(".")[1];
  if (row === undefined) return message;
  const lead = fillText(texts.answers.row, {
    row: Number(row) + 1,
    message: "",
  });
  return message.startsWith(lead) ? message.slice(lead.length) : message;
};

const carry = (fields: readonly Field[], previous: PastResponse) => {
  const { answers, skipped } = prefillAnswers(
    fields,
    previous.answers,
    previous.fields
  );
  return {
    answers,
    skipped: fields
      .filter(({ code }) => skipped.includes(code))
      .map(({ label }) => label),
  };
};

const opening = ({
  fields,
  answers,
  previous = null,
  start = "empty",
}: FormFillOptions): Inner => {
  const base = { errors: {}, undo: null, refusals: 0, skipped: [] };
  const isCarried = start === "previous" && previous !== null;
  if (answers !== undefined)
    return {
      ...base,
      isCarried,
      values: Object.fromEntries(
        Object.entries(answers).map(([code, answer]) => [code, answer.value])
      ),
    };
  if (isCarried) {
    const carried = carry(fields, previous);
    return {
      ...base,
      isCarried,
      values: carried.answers,
      skipped: carried.skipped,
    };
  }
  return {
    ...base,
    isCarried: false,
    values: start === "normal" ? normalAnswers(fields) : {},
  };
};

/**
 * The state of a form being filled, for `FormFill` (`FormFillDialog` holds its own): the values,
 * the previous response carried over with "Aynısını kullan" and what differs from it, and the
 * checks of `checkAnswer` and `validateAnswers` with each refusal at its field or cell.
 */
const useFormFill = (options: FormFillOptions): FormFillState => {
  const { fields, previous = null } = options;
  const texts = useDynamicFormTexts();
  const [initial] = useState(() => opening(options));
  const [state, setState] = useState(initial);
  const rootRef = useRef<HTMLDivElement>(null);
  const { values, isCarried, undo } = state;

  const changes = useMemo(
    () =>
      isCarried && previous !== null
        ? compareAnswers(
            fields,
            toAnswers(fields, withoutBlankRows(fields, values)),
            previous.answers,
            previous.fields
          ).filter(({ changed }) => changed)
        : [],
    [fields, previous, isCarried, values]
  );

  /** The number boxes left with a text that is no number ("-"): the value alone would be empty. */
  const unreadable = (): Record<string, string> =>
    Object.fromEntries(
      [
        ...(rootRef.current?.querySelectorAll<HTMLInputElement>(
          "input[data-number-path]"
        ) ?? []),
      ]
        .filter(
          (box) => box.dataset.numberValue === "" && box.value.trim() !== ""
        )
        .map((box) => [box.dataset.numberPath as string, texts.fill.unreadable])
    );

  const refuse = (
    errors: Readonly<Record<string, string>>,
    kept: Partial<Inner> = {}
  ): void =>
    setState((now) => ({
      ...now,
      ...kept,
      errors,
      refusals: now.refusals + 1,
    }));

  return {
    fields,
    values,
    errors: state.errors,
    isDirty: !holdSame(fields, values, initial.values),
    previous,
    isCarried,
    skipped: state.skipped,
    canUndo: undo !== null && undo.after === values,
    changes,
    refusals: state.refusals,
    rootRef,
    setValue: (code, value, path = code) =>
      setState((now) => ({
        ...now,
        values: { ...now.values, [code]: value },
        // One cell's edit leaves the other cells' errors; a row gone or a field set clears all.
        errors: Object.fromEntries(
          Object.entries(now.errors).filter(
            ([at]) =>
              at !== code &&
              at !== path &&
              !(path === code && at.startsWith(`${code}.`))
          )
        ),
      })),
    takePrevious: () => {
      if (previous === null) return;
      const carried = carry(fields, previous);
      const after = { ...values, ...carried.answers };
      setState((now) => ({
        ...now,
        values: after,
        errors: {},
        isCarried: true,
        skipped: carried.skipped,
        undo: { before: values, after },
      }));
    },
    undoPrevious: () => {
      if (undo === null) return;
      setState((now) => ({
        ...now,
        values: undo.before,
        errors: {},
        isCarried: false,
        skipped: [],
        undo: null,
      }));
    },
    leave: (field, path, value, text) => {
      const checked = checkAnswer(field, value, texts);
      const message =
        value === null && text.trim() !== ""
          ? texts.fill.unreadable
          : checked.ok
            ? null
            : checked.message;
      if (message !== null)
        setState((now) => ({
          ...now,
          errors: { ...now.errors, [path]: message },
        }));
    },
    check: ({ isComplete = true } = {}) => {
      const errors = unreadable();
      // A row whose only text is unreadable looks blank: the rows stay as they are drawn then.
      const tidy =
        Object.keys(errors).length > 0
          ? values
          : withoutBlankRows(fields, values);
      const filled: Record<string, AnswerValue | null> = {};
      const refused = (path: string, message: string): void => {
        errors[path] ??= inPlace(path, message, texts);
      };
      for (const field of fields) {
        const { code } = field;
        const checked = checkAnswer(field, own(tidy, code), texts);
        if (checked.ok) filled[code] = checked.value;
        else if (checked.issues === undefined) refused(code, checked.message);
        else
          for (const issue of checked.issues)
            refused(`${code}.${issue.field}`, issue.message);
      }
      if (isComplete)
        for (const issue of validateAnswers(fields, tidy, texts).issues)
          refused(issue.field.slice(ANSWERS.length), texts.fill.required);
      if (Object.keys(errors).length > 0) {
        refuse(errors, { values: tidy });
        return null;
      }
      setState((now) => ({ ...now, values: tidy, errors }));
      return filled;
    },
    applyIssues: (issues) => {
      const errors: Record<string, string> = {};
      const rest: FieldIssue[] = [];
      for (const issue of issues) {
        const path = issue.field.slice(ANSWERS.length);
        const isKnown =
          issue.field.startsWith(ANSWERS) &&
          fields.some(({ code }) => code === path.split(".")[0]);
        if (isKnown) errors[path] ??= inPlace(path, issue.message, texts);
        else rest.push(issue);
      }
      if (rest.length < issues.length) refuse(errors);
      return rest;
    },
  };
};

export type { FilledValues, FormFillOptions, FormFillState, PastResponse };
export { useFormFill };
