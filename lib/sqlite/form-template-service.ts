import type { FieldIssue } from "@handijitcom/data";
import type {
  FilterValue,
  RecordService,
  RecordServiceRow,
} from "@handijitcom/engine-kit";
import { fieldOf, textOf } from "@handijitcom/engine-kit/sqlite";
import { sortKeyTr } from "@handijitcom/tr";

import {
  DynamicFormError,
  isDynamicFormError,
} from "@handijitcom/domain-dynamic-form";
import type {
  RevisionSummary,
  TemplateId,
  TemplateRow,
} from "@handijitcom/domain-dynamic-form";

import type { DynamicFormService } from "./service";

/** Options of `formTemplateService`. */
type FormTemplateServiceOptions = {
  /** The record type the engine's forms are about (`asset.object`); null for any. */
  readonly targetType: string | null;
  /** The record's field of a template's owner kind (`formTemplateRecord`'s `ownerKind.field`). */
  readonly ownerKindField?: string;
  /** The record's field of a template's target kind (`formTemplateRecord`'s `targetKind.field`). */
  readonly targetKindField?: string;
  /** Only templates of these kinds, for an engine with a record per kind; default every one. */
  readonly kinds?: readonly string[];
};

const orNull = (value: string): string | null => (value === "" ? null : value);

/**
 * The service behind an engine's form template record (`formTemplateRecord`), as engine-kit's
 * `serviceRecordOps` takes it: the list, the card and its save over `templates`. The record saves
 * the code, the name and the kinds; the fields, the description, the status and the target type of
 * a stored template stay as they are (`formOps` writes the fields).
 */
const formTemplateService = (
  forms: DynamicFormService,
  {
    targetType,
    ownerKindField,
    targetKindField,
    kinds,
  }: FormTemplateServiceOptions
): RecordService => {
  const { templates } = forms;

  /** The record's field and the template's part it shows, for each part the record has. */
  const parts: readonly (readonly [
    string,
    "kind" | "ownerKind" | "targetKind",
  ])[] = [
    ["kind", "kind"],
    ...(ownerKindField === undefined
      ? []
      : [[ownerKindField, "ownerKind"] as const]),
    ...(targetKindField === undefined
      ? []
      : [[targetKindField, "targetKind"] as const]),
  ];

  const toRow = (
    template: TemplateRow,
    latest: RevisionSummary | null
  ): RecordServiceRow => ({
    id: template.id,
    version: template.version,
    created_at: template.createdAt,
    updated_at: template.updatedAt,
    deleted_at: null,
    code: template.code,
    name: template.name,
    ...Object.fromEntries(
      parts.map(([field, part]) => [field, orNull(template[part])])
    ),
    revision_no: latest?.revisionNo ?? null,
    effective_from: latest?.effectiveFrom ?? null,
  });

  const isServed = (template: TemplateRow): boolean =>
    kinds === undefined || kinds.includes(template.kind);

  /** A template's value in a column the list can be ordered by. */
  const sortValue = (template: TemplateRow, field: string): string => {
    const part = parts.find(([name]) => name === field)?.[1];
    return sortKeyTr(
      part === undefined
        ? field === "code"
          ? template.code
          : template.name
        : template[part]
    );
  };

  const matches = (
    template: TemplateRow,
    filters: Readonly<Record<string, FilterValue>>
  ): boolean =>
    parts.every(([field, part]) => {
      const picked = filters[field.replaceAll("_", "-")];
      return (
        !Array.isArray(picked) ||
        picked.length === 0 ||
        picked.includes(template[part])
      );
    });

  /** A refusal names the record's fields, where the form shows it. */
  const namingFields = <T>(work: () => T): T => {
    try {
      return work();
    } catch (error) {
      if (!isDynamicFormError(error)) throw error;
      const fields = error.fields.map(({ field, message }): FieldIssue => ({
        field: parts.find(([, part]) => part === field)?.[0] ?? field,
        message,
      }));
      throw new DynamicFormError(error.message, error.code, {
        fields,
        details: error.details,
      });
    }
  };

  return {
    list: ({ search, filters, sort, offset, limit }) => {
      const found = templates
        .list(search === "" ? {} : { query: search })
        .filter((template) => isServed(template) && matches(template, filters))
        .map((template) => ({ template, key: sortValue(template, sort.field) }))
        .sort(
          (a, b) =>
            (Number(a.key > b.key) - Number(a.key < b.key)) *
            (sort.direction === "desc" ? -1 : 1)
        );
      return {
        rows: found
          .slice(offset, offset + limit)
          .map(({ template }) =>
            toRow(template, templates.revisions(template.id)[0] ?? null)
          ),
        total: found.length,
      };
    },
    get: (id) => {
      const template = templates.get(id as TemplateId);
      return template === null || !isServed(template)
        ? null
        : toRow(template, template.latestRevision);
    },
    save: ({ values, version }, previous) => {
      const value = fieldOf(values, previous);
      const draft =
        previous === null ? null : templates.get(previous.id as TemplateId);
      return namingFields(
        () =>
          templates.save({
            id: draft?.id ?? null,
            ...(draft === null
              ? {}
              : {
                  version: version as number,
                  description: draft.description,
                  status: draft.status,
                }),
            targetType: draft === null ? targetType : draft.targetType,
            ownerKind: draft?.ownerKind ?? "",
            targetKind: draft?.targetKind ?? "",
            code: textOf(value("code")),
            name: textOf(value("name")),
            ...Object.fromEntries(
              parts.map(([field, part]) => [part, textOf(value(field))])
            ),
            // The field editor writes the fields; the record keeps them as they are.
            fields: draft?.fields ?? [],
          }).id
      );
    },
    remove: ({ id, version }) => {
      templates.remove(id as TemplateId, version);
    },
    restore: ({ id, version }) => {
      const template = templates.restore(id as TemplateId, version);
      return toRow(template, template.latestRevision);
    },
  };
};

export type { FormTemplateServiceOptions };
export { formTemplateService };
