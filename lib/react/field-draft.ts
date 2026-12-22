import type { FieldIssue } from "@handijitcom/data";
import type { Qty4 } from "@handijitcom/decimal";
import { fieldCode } from "@handijitcom/domain-dynamic-form";
import type {
  DynamicFormTexts,
  Field,
  FieldInput,
  FieldKind,
} from "@handijitcom/domain-dynamic-form";

/** What the dialog holds of a field, whatever its type; each type saves its own part. */
type FieldDraft = {
  readonly label: string;
  readonly kind: FieldKind;
  readonly section: string;
  readonly help: string;
  readonly required: boolean;
  /** One option or column a line. */
  readonly lines: string;
  readonly multiple: boolean;
  readonly unit: string;
  readonly decimals: number;
  readonly lower: number | null;
  readonly upper: number | null;
  /** The scale's ends, as `Qty4`. */
  readonly from: number | null;
  readonly to: number | null;
  readonly fromLabel: string;
  readonly toLabel: string;
  /** A yes or no question's normal answer. */
  readonly normal: boolean | null;
};

const UNIT = 10_000;
/** A new scale runs from 0 to 10, and a new text takes a paragraph. */
const SCALE_END = 10;
const TEXT_LENGTH = 2000;

const linesOf = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
const labelsOf = (list: readonly { readonly label: string }[]): string =>
  list.map(({ label }) => label).join("\n");

const NEW: FieldDraft = {
  label: "",
  kind: "text",
  section: "",
  help: "",
  required: false,
  lines: "",
  multiple: false,
  unit: "",
  decimals: 0,
  lower: null,
  upper: null,
  from: 0,
  to: SCALE_END * UNIT,
  fromLabel: "",
  toLabel: "",
  normal: null,
};

/** A field as the dialog opens it; a new one without one. */
const draftOf = (field: Field | null): FieldDraft => {
  if (field === null) return NEW;
  const { label, kind, section, help, required } = field;
  const base = { ...NEW, label, kind, section, help, required };
  switch (field.kind) {
    case "yes_no":
      return { ...base, normal: field.normal };
    case "choice":
      return {
        ...base,
        lines: labelsOf(field.options),
        multiple: field.multiple,
      };
    case "table":
      return { ...base, lines: labelsOf(field.columns) };
    case "number":
      return { ...base, unit: field.unit, decimals: field.decimals };
    case "measurement":
      return {
        ...base,
        unit: field.unit,
        decimals: field.decimals,
        lower: field.lower,
        upper: field.upper,
      };
    case "scale":
      return {
        ...base,
        from: field.min * UNIT,
        to: field.max * UNIT,
        fromLabel: field.minLabel,
        toLabel: field.maxLabel,
      };
    default:
      return base;
  }
};

/** Each line with the option or the column it was, by its words; a new one with a code of its own. */
const kept = <Item extends { readonly code: string; readonly label: string }>(
  lines: readonly string[],
  before: readonly Item[]
): (Item | { readonly code: string; readonly label: string })[] => {
  const codes = before.map(({ code }) => code);
  const used = new Set<string>();
  return lines.map((label) => {
    const same = before.find(
      (item) => item.label === label && !used.has(item.code)
    );
    if (same !== undefined) {
      used.add(same.code);
      return same;
    }
    const code = fieldCode(label, codes);
    codes.push(code);
    return { code, label };
  });
};

/** The field as the template keeps it; what the dialog does not ask stays as it was. */
const fieldOf = (
  draft: FieldDraft,
  before: Field | null,
  taken: readonly string[]
): FieldInput => {
  const base = {
    // The code stays when the words change: the scores and the old answers name it.
    code: before?.code ?? fieldCode(draft.label, taken),
    label: draft.label.trim(),
    section: draft.section.trim(),
    help: draft.help.trim(),
    required: draft.required,
  };
  const lines = linesOf(draft.lines);
  const unit = draft.unit.trim();
  const { kind, decimals } = draft;
  switch (kind) {
    case "yes_no":
      return { ...base, kind, normal: draft.normal };
    case "choice":
      return {
        ...base,
        kind,
        multiple: draft.multiple,
        options: kept(lines, before?.kind === kind ? before.options : []),
      };
    case "table": {
      const table = before?.kind === kind ? before : null;
      return {
        ...table,
        ...base,
        kind,
        columns: kept(lines, table?.columns ?? []).map((column) =>
          "kind" in column ? column : { ...column, kind: "text" as const }
        ),
      };
    }
    case "number":
      return {
        ...(before?.kind === kind ? before : {}),
        ...base,
        kind,
        unit,
        decimals,
      };
    case "measurement":
      return {
        ...(before?.kind === kind ? before : {}),
        ...base,
        kind,
        unit,
        decimals,
        lower: draft.lower as Qty4 | null,
        upper: draft.upper as Qty4 | null,
      };
    case "scale":
      return {
        ...(before?.kind === kind ? before : {}),
        ...base,
        kind,
        min: Math.round((draft.from as number) / UNIT),
        max: Math.round((draft.to as number) / UNIT),
        minLabel: draft.fromLabel.trim(),
        maxLabel: draft.toLabel.trim(),
      };
    case "text":
      return {
        ...(before?.kind === kind
          ? before
          : { multiline: true, maxLength: TEXT_LENGTH }),
        ...base,
        kind,
      };
    case "photo":
      return { ...(before?.kind === kind ? before : {}), ...base, kind };
    default:
      return { ...base, kind };
  }
};

/** What is plainly missing in the draft, on the dialog's fields; empty when it can be saved. */
const draftIssues = (
  { kind, label, lines, lower, upper, from, to }: FieldDraft,
  t: DynamicFormTexts["editor"]
): FieldIssue[] => [
  ...(label.trim() === ""
    ? [{ field: "label", message: t.labelRequired }]
    : []),
  ...(kind === "choice" && linesOf(lines).length < 2
    ? [{ field: "lines", message: t.optionsFew }]
    : []),
  ...(kind === "table" && linesOf(lines).length === 0
    ? [{ field: "lines", message: t.columnsFew }]
    : []),
  ...(kind === "measurement" && lower === null && upper === null
    ? [{ field: "lower", message: t.boundRequired }]
    : []),
  ...(kind === "scale" && (from === null || to === null || from >= to)
    ? [{ field: "to", message: t.toInvalid }]
    : []),
];

/** The dialog's field of a part the service refused (`fields.2.options.0.label` → `lines`). */
const SHOWN: Readonly<Record<string, string>> = {
  options: "lines",
  columns: "lines",
  min: "from",
  max: "to",
  minLabel: "fromLabel",
  maxLabel: "toLabel",
};

/** The service's refusal of the field at `index`, on the dialog's own fields. */
const shownIssues = (
  issues: readonly FieldIssue[],
  index: number
): FieldIssue[] =>
  issues.map(({ field, message }) => {
    const [list, at, part] = field.split(".");
    return list === "fields" && at === String(index) && part !== undefined
      ? { field: SHOWN[part] ?? part, message }
      : { field: "", message };
  });

export type { FieldDraft };
export { draftIssues, draftOf, fieldOf, shownIssues };
