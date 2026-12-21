import { defineRecord } from "@handijitcom/engine-kit";
import type {
  FieldDef,
  RecordDefinition,
  TextRef,
} from "@handijitcom/engine-kit";

import type { DynamicFormTextOverrides } from "../constants/texts.constants";
import mergeDynamicFormTexts from "./merge-dynamic-form-texts";

/** A value an engine offers and what the user reads for it. */
type FormOption = { readonly value: string; readonly label: TextRef };

/** The record's field a template's owner or target kind is shown and kept under. */
type FormKindField = {
  /** The field's name in the engine's record (`work_order_type`). */
  readonly field: string;
  readonly label: TextRef;
  /** The kinds to pick from, then a column and a filter of the list too; default a text. */
  readonly options?: readonly FormOption[];
};

/** Options of `formTemplateRecord`. */
type FormTemplateRecordOptions = {
  /** The engine's kinds of form (`intake`: "Kabul"); a new template takes the first. */
  readonly kinds: readonly FormOption[];
  /** The kind of owner a template is for (a work order type); default no such field. */
  readonly ownerKind?: FormKindField;
  /** The kind of target a template is for (an object type); default no such field. */
  readonly targetKind?: FormKindField;
  /** Default `form_template`. */
  readonly id?: string;
  /** Default `forms`. */
  readonly module?: string;
  /** Default `forms.template`. */
  readonly channel?: string;
  /** Default `formTemplate`, `formTemplate.plural`. */
  readonly terms?: { readonly one: string; readonly many: string };
  readonly texts?: DynamicFormTextOverrides;
};

/** A filter's id for a field's name (`work_order_type` → `work-order-type`). */
const filterId = (field: string): string => field.replaceAll("_", "-");

/**
 * The form template as an engine's record (Form şablonu), served by `formTemplateService` of the
 * `/sqlite` entry. Its fields (sections, types, units, limits) are the field editor's
 * (`formOps`), and a publish makes a revision; the record shows the latest one and its first day.
 */
const formTemplateRecord = ({
  kinds,
  ownerKind,
  targetKind,
  id = "form_template",
  module = "forms",
  channel = "forms.template",
  terms = { one: "formTemplate", many: "formTemplate.plural" },
  texts,
}: FormTemplateRecordOptions): RecordDefinition => {
  const t = mergeDynamicFormTexts(texts).record;
  const bonds = [targetKind, ownerKind].filter((bond) => bond !== undefined);
  const picked = bonds.filter((bond) => bond.options !== undefined);
  const fields: Record<string, FieldDef> = {
    code: { kind: "code", label: t.code, required: true, search: true },
    name: { kind: "text", label: t.name, required: true, search: true },
    kind: {
      kind: "choice",
      label: t.kind,
      required: true,
      ...(kinds[0] === undefined ? {} : { default: kinds[0].value }),
      options: kinds,
    },
  };
  for (const { field, label, options } of bonds)
    fields[field] =
      options === undefined
        ? { kind: "text", label }
        : { kind: "choice", label, options };
  fields.revision_no = {
    kind: "integer",
    label: t.revisionNo,
    readOnly: true,
  };
  fields.effective_from = {
    kind: "date",
    label: t.effectiveFrom,
    readOnly: true,
  };
  return defineRecord({
    id,
    module,
    class: "main",
    channel,
    terms,
    fields,
    title: "name",
    list: {
      columns: [
        { field: "code" },
        { field: "name" },
        ...picked.map(({ field }) => ({ field })),
        { field: "revision_no", sortable: false },
        { field: "effective_from", sortable: false },
      ],
      defaultSort: { field: "name", direction: "asc" },
      filters: [
        { id: "kind", label: t.kind, field: "kind", kind: "choice" },
        ...picked.map(({ field, label }) => ({
          id: filterId(field),
          label,
          field,
          kind: "choice" as const,
        })),
      ],
    },
    import: false,
    export: false,
    print: false,
  });
};

export type { FormKindField, FormOption, FormTemplateRecordOptions };
export default formTemplateRecord;
