import type { FieldIssue } from "@handijitcom/data";
import type { Qty4 } from "@handijitcom/decimal";

import {
  CODE_PATTERN,
  COLUMN_KINDS,
  FIELD_KINDS,
  LIMITS,
} from "../constants/dynamic-form.constants";
import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import isPlainObject from "../helpers/is-plain-object.helper";
import stepOf from "../helpers/step-of.helper";
import type {
  ChoiceOption,
  Field,
  FieldKind,
  TableColumn,
} from "../types/model";
import fillText from "./fill-text";

/** Whether an optional input part is left out. */
const isAbsent = (value: unknown): boolean =>
  value === undefined || value === null;

/** What a field list is made of: a template's fields, or a table's columns. */
type ListRules = {
  readonly kinds: readonly FieldKind[];
  readonly kindInvalid: string;
  readonly codeDuplicate: string;
};

/** Reads one field input, collecting its issues under `path`. */
const readField = (
  raw: unknown,
  path: string,
  texts: DynamicFormTexts,
  issues: FieldIssue[],
  rules: ListRules
): Field | null => {
  const t = texts.fields;
  const issue = (field: string, message: string): void => {
    issues.push({ field: `${path}.${field}`, message });
  };
  if (!isPlainObject(raw)) {
    issues.push({ field: path, message: t.invalid });
    return null;
  }
  const kind = raw.kind as FieldKind;
  if (!rules.kinds.includes(kind)) {
    issue("kind", rules.kindInvalid);
    return null;
  }

  /** An optional text, trimmed; empty when missing. */
  const text = (name: string, max: number, tooLong: string): string => {
    const value = raw[name];
    if (value === undefined || value === null) return "";
    if (typeof value !== "string") {
      issue(name, texts.common.invalid);
      return "";
    }
    const trimmed = value.trim();
    if (trimmed.length > max) issue(name, fillText(tooLong, { max }));
    return trimmed;
  };
  /** An optional switch. */
  const flag = (name: string, fallback: boolean): boolean => {
    const value = raw[name];
    if (value === undefined) return fallback;
    if (typeof value !== "boolean") {
      issue(name, t.flagInvalid);
      return fallback;
    }
    return value;
  };
  /** An optional whole number within `min` … `max`, or the fallback with an issue. */
  const whole = (
    name: string,
    fallback: number,
    min: number,
    max: number,
    message: string
  ): number => {
    const value = raw[name];
    if (value === undefined) return fallback;
    if (
      !Number.isInteger(value) ||
      (value as number) < min ||
      (value as number) > max
    ) {
      issue(name, message);
      return fallback;
    }
    return value as number;
  };
  /** An optional `Qty4` bound of a number or a measurement with `decimals` decimals. */
  const bound = (name: string, decimals: number): Qty4 | null => {
    const value = raw[name];
    if (value === undefined || value === null) return null;
    if (!Number.isSafeInteger(value)) {
      issue(name, t.limitInvalid);
      return null;
    }
    if ((value as number) % stepOf(decimals) !== 0) {
      issue(name, fillText(t.limitPrecision, { decimals }));
      return null;
    }
    return value as Qty4;
  };

  const code = raw.code;
  if (typeof code !== "string" || !CODE_PATTERN.test(code))
    issue("code", fillText(t.codeInvalid, { max: LIMITS.code }));
  const label = text("label", LIMITS.label, t.labelTooLong);
  if (label === "" && issues.every((entry) => entry.field !== `${path}.label`))
    issue("label", t.labelRequired);
  const base = {
    code: typeof code === "string" ? code : "",
    label,
    section: text("section", LIMITS.section, t.sectionTooLong),
    help: text("help", LIMITS.help, t.helpTooLong),
    required: flag("required", false),
  };

  switch (kind) {
    case "yes_no": {
      const normal = raw.normal;
      if (
        normal !== undefined &&
        normal !== null &&
        typeof normal !== "boolean"
      )
        issue("normal", t.flagInvalid);
      return {
        ...base,
        kind,
        normal: typeof normal === "boolean" ? normal : null,
      };
    }
    case "choice": {
      const list = raw.options;
      const options: ChoiceOption[] = [];
      if (!Array.isArray(list) || list.length < 2) {
        issue("options", t.optionsTooFew);
      } else if (list.length > LIMITS.options) {
        issue("options", fillText(t.optionsTooMany, { max: LIMITS.options }));
      } else {
        const seen = new Set<string>();
        list.forEach((option: unknown, index) => {
          const at = `options.${String(index)}`;
          if (!isPlainObject(option)) {
            issue(at, t.invalid);
            return;
          }
          const optionCode = option.code;
          if (
            typeof optionCode !== "string" ||
            !CODE_PATTERN.test(optionCode)
          ) {
            issue(
              `${at}.code`,
              fillText(t.optionCodeInvalid, { max: LIMITS.code })
            );
          } else if (seen.has(optionCode)) {
            issue(
              `${at}.code`,
              fillText(t.optionCodeDuplicate, { code: optionCode })
            );
          } else seen.add(optionCode);
          const optionLabel = option.label;
          if (typeof optionLabel !== "string" || optionLabel.trim() === "")
            issue(`${at}.label`, t.optionLabelRequired);
          else if (optionLabel.trim().length > LIMITS.label)
            issue(
              `${at}.label`,
              fillText(t.labelTooLong, { max: LIMITS.label })
            );
          const normal = option.normal;
          if (normal !== undefined && typeof normal !== "boolean")
            issue(`${at}.normal`, t.flagInvalid);
          options.push({
            code: typeof optionCode === "string" ? optionCode : "",
            label: typeof optionLabel === "string" ? optionLabel.trim() : "",
            normal: normal === true,
          });
        });
      }
      return { ...base, kind, options, multiple: flag("multiple", false) };
    }
    case "number":
    case "measurement": {
      const decimals = whole(
        "decimals",
        0,
        0,
        LIMITS.decimals,
        fillText(t.decimalsInvalid, { max: LIMITS.decimals })
      );
      const unit = text("unit", LIMITS.unit, t.unitTooLong);
      const min = bound("min", decimals);
      const max = bound("max", decimals);
      if (min !== null && max !== null && min > max)
        issue("max", t.rangeReversed);
      if (kind === "number") return { ...base, kind, unit, decimals, min, max };
      const lower = bound("lower", decimals);
      const upper = bound("upper", decimals);
      if (isAbsent(raw.lower) && isAbsent(raw.upper))
        issue("lower", t.bandRequired);
      if (lower !== null && upper !== null && lower > upper)
        issue("upper", t.bandReversed);
      const outside = [lower, upper].some(
        (value) =>
          value !== null &&
          ((min !== null && value < min) || (max !== null && value > max))
      );
      if (outside) issue("lower", t.bandOutside);
      return { ...base, kind, unit, decimals, lower, upper, min, max };
    }
    case "scale": {
      const { min, max } = raw;
      const sound =
        Number.isInteger(min) &&
        Number.isInteger(max) &&
        Math.abs(min as number) <= LIMITS.scaleBound &&
        Math.abs(max as number) <= LIMITS.scaleBound &&
        (min as number) < (max as number) &&
        (max as number) - (min as number) <= LIMITS.scaleSpan;
      if (!sound)
        issue("max", fillText(t.scaleInvalid, { span: LIMITS.scaleSpan }));
      const low = sound ? (min as number) : 0;
      const high = sound ? (max as number) : 1;
      const normalFrom = raw.normalFrom;
      let from: number | null = null;
      if (normalFrom !== undefined && normalFrom !== null) {
        if (
          !Number.isInteger(normalFrom) ||
          (normalFrom as number) < low ||
          (normalFrom as number) > high
        )
          issue("normalFrom", t.scaleNormalInvalid);
        else from = normalFrom as number;
      }
      return {
        ...base,
        kind,
        min: low,
        max: high,
        minLabel: text("minLabel", LIMITS.section, t.scaleLabelTooLong),
        maxLabel: text("maxLabel", LIMITS.section, t.scaleLabelTooLong),
        normalFrom: from,
      };
    }
    case "text":
      return {
        ...base,
        kind,
        multiline: flag("multiline", false),
        maxLength: whole(
          "maxLength",
          LIMITS.textDefault,
          1,
          LIMITS.text,
          fillText(t.textLengthInvalid, { max: LIMITS.text })
        ),
      };
    case "photo":
      return {
        ...base,
        kind,
        maxCount: whole(
          "maxCount",
          LIMITS.photosDefault,
          1,
          LIMITS.photos,
          fillText(t.photoCountInvalid, { max: LIMITS.photos })
        ),
      };
    case "signature":
      return { ...base, kind };
    case "table": {
      const list = raw.columns;
      let columns: TableColumn[] = [];
      if (!Array.isArray(list) || list.length === 0)
        issue("columns", t.columnsRequired);
      else if (list.length > LIMITS.columns)
        issue("columns", fillText(t.tooManyColumns, { max: LIMITS.columns }));
      else
        columns = readList(list, `${path}.columns`, texts, issues, {
          kinds: COLUMN_KINDS,
          kindInvalid: t.columnKindInvalid,
          codeDuplicate: t.columnCodeDuplicate,
        }).map((column) => ({ ...(column as TableColumn), section: "" }));
      return {
        ...base,
        kind,
        columns,
        maxRows: whole(
          "maxRows",
          LIMITS.rowsDefault,
          1,
          LIMITS.rows,
          fillText(t.rowCountInvalid, { max: LIMITS.rows })
        ),
      };
    }
  }
};

/** Reads a list of field inputs, each code once, collecting the issues under `path`. */
function readList(
  input: readonly unknown[],
  path: string,
  texts: DynamicFormTexts,
  issues: FieldIssue[],
  rules: ListRules
): Field[] {
  const fields: Field[] = [];
  const seen = new Set<string>();
  input.forEach((raw, index) => {
    const at = `${path}.${String(index)}`;
    const field = readField(raw, at, texts, issues, rules);
    if (field === null) return;
    if (field.code !== "") {
      if (seen.has(field.code))
        issues.push({
          field: `${at}.code`,
          message: fillText(rules.codeDuplicate, { code: field.code }),
        });
      seen.add(field.code);
    }
    fields.push(field);
  });
  return fields;
}

/**
 * A template's field list as an editor gave it, read into fields with their defaults, and every
 * issue under `fields.<index>.<part>` (a table's under `fields.<index>.columns.<index>.<part>`;
 * codes unique, labels given, each type's parts sound). The
 * fields are sound only when `issues` is empty. It takes anything, as a list sent across the
 * data process's bridge may be anything. A draft (`isDraft`) may still be empty.
 */
const checkFields = (
  input: unknown,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS,
  { isDraft = false }: { readonly isDraft?: boolean } = {}
): { fields: Field[]; issues: FieldIssue[] } => {
  const issues: FieldIssue[] = [];
  if (!Array.isArray(input) || (input.length === 0 && !isDraft)) {
    issues.push({ field: "fields", message: texts.templates.fieldsRequired });
    return { fields: [], issues };
  }
  if (input.length > LIMITS.fields) {
    issues.push({
      field: "fields",
      message: fillText(texts.templates.tooManyFields, { max: LIMITS.fields }),
    });
    return { fields: [], issues };
  }
  const fields = readList(input, "fields", texts, issues, {
    kinds: FIELD_KINDS,
    kindInvalid: texts.fields.kindInvalid,
    codeDuplicate: texts.fields.codeDuplicate,
  });
  return { fields, issues };
};

export default checkFields;
