import type {
  AnswerValue,
  DynamicFormTexts,
  TableColumn,
} from "@handijitcom/domain-dynamic-form";
import {
  ChipGroup,
  Combobox,
  Input,
  QuantityInput,
  ScaledInput,
  Select,
  Textarea,
} from "@handijitcom/ui";
import type { ReactElement } from "react";

/** At most this many choices are chips; more are a list (TASARIM section 5). */
const MAX_CHIPS = 7;
/** At most this many are a plain list; more are searched. */
const MAX_LIST = 20;

const YES = "yes";
const NO = "no";

/** The option of a list that clears the answer; no option's code is empty. */
const NONE = "";

type ValueControlProps = {
  /** A field of a plain value, or a table's column. */
  field: TableColumn;
  /** Its path among the errors: `<code>`, or `<code>.<row>.<column>`. */
  path: string;
  value: AnswerValue | null;
  onChange: (value: AnswerValue | null) => void;
  /** The control lost the focus with this text in it. */
  onLeave: (text: string) => void;
  texts: DynamicFormTexts;
  /** The control's accessible name: the field's label, a cell's column and row. */
  name: string;
  /** In a table: small, a choice always a list. */
  isCell: boolean;
  isDisabled: boolean;
  /** What ui's `Field` gives its control. */
  aria: {
    id: string;
    required?: boolean | undefined;
    "aria-invalid"?: boolean | undefined;
    "aria-describedby"?: string | undefined;
  };
};

/** One plain value's control by its type, in a form or in a table's cell. */
const ValueControl = ({
  field,
  path,
  value,
  onChange,
  onLeave,
  texts,
  name,
  isCell,
  isDisabled,
  aria: given,
}: ValueControlProps): ReactElement => {
  const size = isCell ? ("sm" as const) : ("md" as const);
  // ui's props are exact: a part left out is not passed as undefined.
  const aria = {
    id: given.id,
    ...(given.required === true ? { required: true } : {}),
    ...(given["aria-invalid"] === true ? { "aria-invalid": true } : {}),
    ...(given["aria-describedby"] === undefined
      ? {}
      : { "aria-describedby": given["aria-describedby"] }),
  };

  const chooseOne = (
    options: readonly { readonly value: string; readonly label: string }[],
    chosen: string | null,
    onChoose: (code: string | null) => void
  ): ReactElement => {
    if (!isCell && options.length <= MAX_CHIPS)
      return (
        <ChipGroup
          {...aria}
          label={name}
          options={[...options]}
          value={chosen}
          onChange={onChoose}
          isDisabled={isDisabled}
        />
      );
    if (options.length <= MAX_LIST)
      return (
        <Select
          {...aria}
          label={name}
          size={size}
          options={
            chosen === null
              ? [...options]
              : [{ value: NONE, label: texts.display.empty }, ...options]
          }
          value={chosen}
          placeholder={texts.fill.choose}
          onChange={(code) => onChoose(code === NONE ? null : code)}
          isDisabled={isDisabled}
        />
      );
    return (
      <Combobox
        {...aria}
        label={name}
        size={size}
        options={[...options]}
        value={chosen}
        labels={{
          placeholder: texts.fill.choose,
          searchPlaceholder: texts.fill.search,
          emptyMessage: texts.fill.noMatch,
          clearLabel: texts.fill.clear,
        }}
        isClearable
        onChange={onChoose}
        isDisabled={isDisabled}
      />
    );
  };

  // `check` finds a box left with a text that is no number by these two marks.
  const numberMarks = {
    "data-number-path": path,
    "data-number-value": value === null ? "" : String(value as number),
  };

  switch (field.kind) {
    case "yes_no":
      return chooseOne(
        [
          { value: YES, label: texts.display.yes },
          { value: NO, label: texts.display.no },
        ],
        value === null ? null : value === true ? YES : NO,
        (code) => onChange(code === null ? null : code === YES)
      );
    case "choice": {
      const options = field.options.map(({ code, label }) => ({
        value: code,
        label,
      }));
      if (!field.multiple)
        return chooseOne(options, value as string | null, onChange);
      return (
        <ChipGroup
          {...aria}
          isMultiple
          label={name}
          size={size}
          options={options}
          value={[...((value ?? []) as readonly string[])]}
          onChange={(codes) => onChange(codes.length === 0 ? null : codes)}
          isDisabled={isDisabled}
        />
      );
    }
    case "scale": {
      if (!isCell && field.max - field.min < MAX_CHIPS)
        return chooseOne(
          Array.from({ length: field.max - field.min + 1 }, (_, step) => {
            const point = String(field.min + step);
            return { value: point, label: point };
          }),
          value === null ? null : String(value as number),
          (code) => onChange(code === null ? null : Number(code))
        );
      return (
        <ScaledInput
          {...aria}
          {...numberMarks}
          aria-label={name}
          size={size}
          scaleDigits={0}
          isGrouped={false}
          min={field.min < 0 ? Number.MIN_SAFE_INTEGER : 0}
          value={value as number | null}
          onChange={onChange}
          onBlur={(event) => onLeave(event.currentTarget.value)}
          disabled={isDisabled}
        />
      );
    }
    case "number":
    case "measurement":
      return (
        <QuantityInput
          {...aria}
          {...numberMarks}
          aria-label={name}
          size={size}
          unitDigits={field.decimals}
          {...(field.unit === "" ? {} : { unit: field.unit })}
          // Only the sign is the box's: a value past a limit is said, never changed or swallowed.
          min={
            field.min !== null && field.min >= 0 ? 0 : Number.MIN_SAFE_INTEGER
          }
          value={value as number | null}
          onChange={onChange}
          onBlur={(event) => onLeave(event.currentTarget.value)}
          disabled={isDisabled}
        />
      );
    case "text": {
      const text = {
        ...aria,
        "aria-label": name,
        value: (value ?? "") as string,
        maxLength: field.maxLength,
        disabled: isDisabled,
      };
      return field.multiline && !isCell ? (
        <Textarea
          {...text}
          rows={3}
          isAutoSize
          maxRows={8}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      ) : (
        <Input
          {...text}
          size={size}
          autoComplete="off"
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      );
    }
  }
};

export { MAX_CHIPS, ValueControl };
