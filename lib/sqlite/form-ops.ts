import type { FieldIssue } from "@handijitcom/data";
import { inputSchema } from "@handijitcom/engine-kit";
import type { StandardSchema } from "@handijitcom/engine-kit";
import { operation, operationTable } from "@handijitcom/engine-kit/sqlite";
import type {
  OperationTable,
  OperationWorld,
} from "@handijitcom/engine-kit/sqlite";

import {
  DynamicFormError,
  fillText,
  formChannels,
  mergeDynamicFormTexts,
  normalValue,
} from "@handijitcom/domain-dynamic-form";
import type {
  AnswersInput,
  AnswerValue,
  DynamicFormTextOverrides,
  Field,
  FieldInput,
  RecordRef,
  ResponseId,
  TemplateDetail,
  TemplateId,
} from "@handijitcom/domain-dynamic-form";

import type { DynamicFormService } from "./service";

/** Options of `formOps`. */
type FormOpsOptions = {
  /** The record type the engine's forms are about (`asset.object`, `practice.client`). */
  readonly targetType: string;
  /** The module the operations belong to. Default `forms`. */
  readonly module?: string;
  /** The channels' prefix (`formChannels`). Default `forms`. */
  readonly channel?: string;
  /**
   * The most fields a template of a kind takes (`{ measurement: 7 }`: a form filled in one
   * dialog); default the package's own limit.
   */
  readonly maxFields?: Readonly<Record<string, number>>;
  /**
   * The moment a response is started at (its `filledAt`): the engine's company clock, which a
   * sample load moves to the past's own days. Default the file's clock.
   */
  readonly now?: () => string;
  readonly texts?: DynamicFormTextOverrides;
};

type Values = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Values =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A field with its one normal answer (none: null), which quick entry records when left empty. */
const withNormal = (
  field: Field
): Field & { readonly normalAnswer: AnswerValue | null } => ({
  ...field,
  normalAnswer: normalValue(field) ?? null,
});

/**
 * The form operations of an engine (its channels: `formChannels`, `formOperations`) over the
 * form service: a template's fields and its publish, the form a screen fills before its record
 * exists, a response opened, answered with only what is out of normal, the earlier ones beside it
 * and an earlier one's answers to begin with. Each answers `{ ok: true, value }` or the refusal
 * (`operationTable`). The service checks every value; an input is read here only for its shape.
 */
const formOps = (
  world: OperationWorld,
  forms: DynamicFormService,
  {
    targetType,
    module = "forms",
    channel = "forms",
    maxFields = {},
    now,
    texts,
  }: FormOpsOptions
): OperationTable => {
  const t = mergeDynamicFormTexts(texts);
  const channels = formChannels(channel);
  const { templates, responses } = forms;

  /** An input object: the texts it needs, those it may have, and the objects it needs or may have. */
  const input = <T>(
    needed: readonly string[],
    optional: readonly string[] = [],
    objects: readonly string[] = [],
    optionalObjects: readonly string[] = []
  ): StandardSchema<unknown, T> =>
    inputSchema<T>((value) => {
      const given = isRecord(value) ? value : {};
      const issues: FieldIssue[] = [
        ...needed.filter((name) => {
          const text = given[name];
          return typeof text !== "string" || text.trim() === "";
        }),
        ...optional.filter(
          (name) => given[name] !== undefined && typeof given[name] !== "string"
        ),
        ...objects.filter((name) => !isRecord(given[name])),
        ...optionalObjects.filter(
          (name) => given[name] !== undefined && !isRecord(given[name])
        ),
      ].map((field) => ({ field, message: t.common.invalid }));
      return issues.length > 0 ? { issues } : { value: given as T };
    });

  const refuse = (
    code: "INVALID" | "NOT_FOUND",
    message: string,
    reason: string,
    field?: string
  ): never => {
    throw new DynamicFormError(message, code, {
      fields: field === undefined ? [] : [{ field, message }],
      details: { reason },
    });
  };

  const draftOf = (id: TemplateId): TemplateDetail =>
    templates.get(id) ??
    refuse("NOT_FOUND", t.templates.notFound, "templateNotFound", "id");

  /** The first template that fits, the one both a screen's form and a new response take. */
  const matching = (given: {
    readonly kind?: string;
    readonly ownerKind?: string;
    readonly targetKind?: string;
    readonly targetType?: string;
  }) => templates.match({ targetType, ...given })[0];

  const targetOf = (id: string | undefined): { target?: RecordRef } =>
    id === undefined ? {} : { target: { type: targetType, id } };

  return operationTable(world, module, {
    [channels.publish]: operation({
      input: input<{
        id: TemplateId;
        version: number;
        effectiveFrom?: string;
      }>(["id"], ["effectiveFrom"]),
      write: true,
      run: ({ id, version, effectiveFrom }) =>
        templates.publish(
          id,
          version,
          effectiveFrom === undefined ? {} : { effectiveFrom }
        ).revisionNo,
    }),
    [channels.getFields]: operation({
      input: input<{ id: TemplateId }>(["id"]),
      run: ({ id }) => {
        const draft = draftOf(id);
        return { id: draft.id, version: draft.version, fields: draft.fields };
      },
    }),
    // With an id, the field editor's write; without one, a new template with its fields (a
    // sector's install), or without any yet.
    [channels.saveFields]: operation({
      input: input<{
        id?: TemplateId;
        version?: number;
        code?: string;
        name?: string;
        kind?: string;
        ownerKind?: string;
        targetKind?: string;
        fields: readonly FieldInput[];
      }>([], ["id", "code", "name", "kind", "ownerKind", "targetKind"]),
      undo: t.operations.fieldsSaved,
      run: ({ id, version, fields, ...given }) => {
        const draft = id === undefined ? null : draftOf(id);
        const kind = draft?.kind ?? given.kind ?? "";
        const max = Object.hasOwn(maxFields, kind)
          ? (maxFields[kind] as number)
          : Infinity;
        if (Array.isArray(fields) && fields.length > max)
          refuse(
            "INVALID",
            fillText(t.operations.tooManyFields, { max }),
            "tooManyFields",
            "fields"
          );
        const saved = templates.save(
          draft === null
            ? {
                id: null,
                code: given.code ?? "",
                name: given.name ?? "",
                kind,
                targetType,
                ownerKind: given.ownerKind ?? "",
                targetKind: given.targetKind ?? "",
                fields,
              }
            : { ...draft, version: version as number, fields }
        );
        return { id: saved.id, version: saved.version };
      },
    }),
    [channels.match]: operation({
      input: input<{ kind: string; ownerKind?: string; targetKind?: string }>(
        ["kind"],
        ["ownerKind", "targetKind"]
      ),
      run: ({ kind, ownerKind, targetKind }) => {
        const found = matching({
          kind,
          ...(ownerKind === undefined ? {} : { ownerKind }),
          ...(targetKind === undefined ? {} : { targetKind }),
        });
        const revision =
          found === undefined ? null : templates.revisionInForce(found.id);
        return found === undefined || revision === null
          ? null
          : {
              template: found.id,
              name: found.name,
              fields: revision.fields.map(withNormal),
            };
      },
    }),
    [channels.start]: operation({
      input: input<{
        template?: TemplateId;
        kind?: string;
        ownerKind?: string;
        targetKind?: string;
        owner: RecordRef;
        target?: RecordRef;
        prefillFrom?: ResponseId | "previous";
      }>(
        [],
        ["template", "kind", "ownerKind", "targetKind", "prefillFrom"],
        ["owner"],
        ["target"]
      ),
      undo: t.operations.started,
      run: ({
        template,
        kind,
        ownerKind,
        targetKind,
        owner,
        target,
        prefillFrom,
      }) =>
        responses.start({
          templateId:
            template ??
            matching({
              ...(kind === undefined ? {} : { kind }),
              ...(ownerKind === undefined ? {} : { ownerKind }),
              ...(targetKind === undefined ? {} : { targetKind }),
              ...(target === undefined ? {} : { targetType: target.type }),
            })?.id ??
            refuse("NOT_FOUND", t.operations.noTemplate, "noTemplate"),
          owner,
          ...(target === undefined ? {} : { target }),
          ...(prefillFrom === undefined ? {} : { prefillFrom }),
          ...(now === undefined ? {} : { filledAt: now() }),
        }).id,
    }),
    // Only what is out of normal is given; every other field takes its one normal answer.
    [channels.answer]: operation({
      input: input<{ id: ResponseId; version: number; values: AnswersInput }>(
        ["id"],
        [],
        ["values"]
      ),
      undo: t.operations.answered,
      run: ({ id, version, values }) => {
        const current =
          responses.get(id) ??
          refuse("NOT_FOUND", t.responses.notFound, "responseNotFound");
        const saved = responses.save(current.revisionId, values, {
          id,
          version,
          fillNormal: true,
        });
        return { version: saved.version, outOfNormal: saved.outOfNormal };
      },
    }),
    [channels.previous]: operation({
      input: input<{ template: TemplateId; target: string; limit?: number }>([
        "template",
        "target",
      ]),
      run: ({ template, target, limit }) =>
        responses
          .previousFor({
            templateId: template,
            target: { type: targetType, id: target },
            ...(limit === undefined ? {} : { limit }),
          })
          .map(({ id, filledAt, revision, answers }) => ({
            id,
            filledAt,
            fields: revision.fields,
            answers,
          })),
    }),
    [channels.prefill]: operation({
      input: input<{
        template: TemplateId;
        target?: string;
        from?: ResponseId;
        day?: string;
      }>(["template"], ["target", "from", "day"]),
      run: ({ template, target, from, day }) => {
        const { revision, ...filled } = responses.prefill({
          templateId: template,
          ...targetOf(target),
          ...(from === undefined ? {} : { from }),
          ...(day === undefined ? {} : { day }),
        });
        return {
          revision: revision.id,
          fields: revision.fields.map(withNormal),
          ...filled,
        };
      },
    }),
  });
};

export type { FormOpsOptions };
export { formOps };
