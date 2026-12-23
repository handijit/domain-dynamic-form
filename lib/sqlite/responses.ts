import { isCalendarDate, isId, isInstant, uniqueKey } from "@handijitcom/data";
import type { FieldIssue, Row } from "@handijitcom/data";

import {
  answerNormal,
  checkAnswer,
  compareAnswers,
  fillText,
  LIMITS,
  normalValue,
  prefillAnswers,
  sameValue,
  validateAnswers,
} from "@handijitcom/domain-dynamic-form";
import type {
  Answer,
  AnsweredField,
  AnswersInput,
  AnswerValue,
  Comparison,
  DynamicFormEvent,
  Field,
  FieldKind,
  HistoryInput,
  HistoryPoint,
  MissingRequired,
  Prefill,
  PrefillInput,
  PreviousInput,
  RecordRef,
  ResponseDetail,
  ResponseId,
  ResponseListInput,
  ResponseRow,
  ResponseSaveOptions,
  Revision,
  RevisionId,
  StartInput,
  TemplateId,
  Validation,
} from "@handijitcom/domain-dynamic-form";

import {
  answerId,
  columnsOf,
  packAnswers,
  storedValue,
  unpackAnswers,
} from "./answers";
import { isRecordRef, refOf } from "./context";
import type { Internals } from "./context";

/**
 * What `responses.requirement` is asked with: `@handijitcom/workflow`'s `RequirementContext`
 * fits as it is (the flow's subject is the responses' owner).
 */
type FormRequirementContext = {
  /** `template`: a template code the owner must have a response of; `completed`: true when it must be completed. */
  readonly params?: Readonly<Record<string, unknown>>;
  readonly subjectType: string;
  readonly subjectId: string;
};

/** The responses part of the service. */
type ResponsesPart = {
  /**
   * Saves a response bound to `revisionId` (a new one without `options.id`): the answers named
   * are set or cleared, the others kept. Every answer is checked against its field; required
   * fields may stay empty until `complete`. A save that changes only answers moves the
   * response's `version` as well. Answers the response as it now is.
   */
  readonly save: (
    revisionId: RevisionId,
    answers: AnswersInput,
    options?: ResponseSaveOptions
  ) => ResponseDetail;
  /** A live response with its answers; null when it is gone. */
  readonly get: (id: ResponseId) => ResponseDetail | null;
  /** The live responses, the latest filled first. */
  readonly list: (filter?: ResponseListInput) => ResponseRow[];
  /** Whether the response's required fields are answered. */
  readonly validate: (id: ResponseId) => Validation;
  /** Completes a response whose required fields are answered (`INVALID` with them otherwise). */
  readonly complete: (id: ResponseId, version: number) => ResponseDetail;
  /** Opens a completed response for changes again; the reason goes to the journal. */
  readonly reopen: (
    id: ResponseId,
    version: number,
    reason?: string
  ) => ResponseDetail;
  /** Soft delete of an open response. */
  readonly remove: (id: ResponseId, version: number) => void;
  /** Brings a removed response back. */
  readonly restore: (id: ResponseId, version: number) => ResponseDetail;
  /**
   * The response filled before this one on the same template about the same target (any
   * revision); null without a target or an earlier one.
   */
  readonly previous: (id: ResponseId) => ResponseDetail | null;
  /** The response's answers beside the previous response's. */
  readonly compare: (id: ResponseId) => Comparison;
  /** A field's answers about one target across its responses, the latest first. */
  readonly history: (input: HistoryInput) => HistoryPoint[];
  /**
   * A `@handijitcom/workflow` requirement: true when every live response the subject owns (of
   * the `template` param's template, when given; at least one then) has its required fields
   * answered (and is completed, with `completed: true`); otherwise the sentence that says what
   * is missing.
   */
  readonly requirement: (context: FormRequirementContext) => boolean | string;
  /**
   * Opens a response on the template's revision in force on `input.day` (default today), for
   * an owner and a target (engine servis `forms.response.start`), empty or with an earlier
   * response's answers (`input.prefillFrom`).
   */
  readonly start: (input: StartInput) => ResponseDetail;
  /**
   * What a new response would start with: the revision in force and an earlier response's
   * answers that still fit it (`prefillAnswers`), the target's latest one or `input.from`, which
   * is of the same template and, when both name one, about the same target. It writes nothing: a
   * screen shows the answers and saves what the user leaves.
   */
  readonly prefill: (input: PrefillInput) => Prefill;
  /**
   * The responses filled about a target on a template, the latest first (any revision): the
   * previous values beside a form (engine servis `forms.response.previous`).
   */
  readonly previousFor: (input: PreviousInput) => ResponseDetail[];
  /**
   * The live responses an owner has with required fields still empty (engine servis
   * `forms.missingRequired`: a work order's completion check), in the order they were filled.
   */
  readonly missingRequired: (owner: RecordRef) => MissingRequired[];
};

/** A response row with its revision's number and names, as the list query reads it. */
type ResponseListRow = Row & {
  revision_no: number;
  revision_code: string;
  revision_name: string;
};

const RESPONSE_SELECT = `SELECT r.*, v.revision_no AS revision_no, v.code AS revision_code, v.name AS revision_name
  FROM dynamicform_response r JOIN dynamicform_revision v ON v.id = r.revision_id`;

/** The order responses are read in, the latest filled first. */
const LATEST_FILLED = "r.filled_at DESC, r.id DESC";

const toRow = (row: ResponseListRow): ResponseRow => ({
  id: row.id as ResponseId,
  version: row.version as number,
  templateId: row.template_id as TemplateId,
  revisionId: row.revision_id as RevisionId,
  revisionNo: row.revision_no,
  templateCode: row.revision_code,
  templateName: row.revision_name,
  owner: refOf(row.owner_type, row.owner_id),
  target: refOf(row.target_type, row.target_id),
  filledAt: row.filled_at as string,
  filledBy: row.filled_by as string | null,
  completedAt: row.completed_at as string | null,
  createdAt: row.created_at as string,
  updatedAt: row.updated_at as string,
});

/** One stored answer row read; undefined when it holds no value this version can read. */
const readOne = (row: Row): Answer | undefined => {
  const value = storedValue(row);
  if (value === undefined) return undefined;
  return {
    fieldCode: row.field_code as string,
    kind: row.kind as FieldKind,
    value,
    normal: row.normal === null ? null : row.normal === 1,
    note: row.note as string,
  };
};

/** A record's own entry under a field code (`constructor` is a field code like any other). */
const own = <T>(record: Readonly<Record<string, T>>, code: string) =>
  Object.hasOwn(record, code) ? record[code] : undefined;

const createResponses = (x: Internals): ResponsesPart => {
  const t = x.texts.responses;

  /** The revision of an id, read, or the refusal. */
  const revisionOf = (id: unknown): Revision => {
    const row = typeof id === "string" ? x.revisionRow(id) : undefined;
    if (row === undefined)
      return x.fail("NOT_FOUND", x.texts.templates.revisionNotFound);
    return x.readRevision(row);
  };

  /** Whether a response keeps its answers in its own row; it stays as it was first written. */
  const isTogether = (row: Row | null): boolean =>
    row === null ? x.answersTogether : typeof row.answers === "string";

  /** The live answers of a response, by field code. */
  const readAnswers = (
    row: Row,
    fields: readonly Field[]
  ): Record<string, Answer> => {
    if (isTogether(row)) return unpackAnswers(row.answers, fields);
    const answers: Record<string, Answer> = {};
    const rows = x.stores.answer.list({
      where: "response_id = ?",
      params: [row.id as string],
    });
    for (const each of rows) {
      const answer = readOne(each);
      if (answer !== undefined) answers[answer.fieldCode] = answer;
    }
    return answers;
  };

  const listRow = (id: string, deleted = false): ResponseListRow | undefined =>
    x.get<ResponseListRow>(
      `${RESPONSE_SELECT} WHERE r.id = ? AND r.deleted_at IS ${deleted ? "NOT NULL" : "NULL"}`,
      id
    );

  const detailOf = (row: ResponseListRow): ResponseDetail => {
    const revision = revisionOf(row.revision_id);
    const answers = readAnswers(row, revision.fields);
    return {
      ...toRow(row),
      revision,
      answers,
      outOfNormal: revision.fields
        .filter((field) => own(answers, field.code)?.normal === false)
        .map((field) => field.code),
    };
  };

  /** The live response, or the refusal. */
  const live = (id: unknown): ResponseListRow => {
    const row = typeof id === "string" ? listRow(id) : undefined;
    if (row === undefined) return x.fail("NOT_FOUND", t.notFound);
    return row;
  };

  const eventOf = (
    type:
      | "dynamicform.response.saved"
      | "dynamicform.response.completed"
      | "dynamicform.response.reopened"
      | "dynamicform.response.removed",
    row: Row
  ): DynamicFormEvent => ({
    type,
    responseId: row.id as ResponseId,
    templateId: row.template_id as TemplateId,
    revisionId: row.revision_id as RevisionId,
    owner: refOf(row.owner_type, row.owner_id),
    target: refOf(row.target_type, row.target_id),
  });

  /** Writes one answer (null clears it); answers whether a row changed. */
  const writeAnswer = (
    responseId: string,
    field: Field,
    value: AnswerValue | null,
    note: string
  ): boolean => {
    const store = x.stores.answer;
    const id = answerId(responseId, field.code);
    const existing = store.get(id, { deleted: true });
    if (value === null) {
      if (existing === undefined || existing.deleted_at !== null) return false;
      store.remove(id, existing.version as number);
      return true;
    }
    const normal = answerNormal(field, value);
    const values = {
      ...columnsOf(field.kind, value),
      normal: normal === null ? null : normal ? 1 : 0,
      note,
    };
    if (existing === undefined) {
      store.insert({
        id,
        response_id: responseId,
        field_code: field.code,
        kind: field.kind,
        ...values,
      });
      return true;
    }
    const current =
      existing.deleted_at === null
        ? existing
        : store.restore(id, existing.version as number);
    const updated = store.update(id, current.version as number, {
      kind: field.kind,
      ...values,
    });
    return updated.version !== existing.version;
  };

  const save = (
    revisionId: RevisionId,
    answers: AnswersInput,
    options: ResponseSaveOptions = {}
  ): ResponseDetail =>
    x.data.transaction(() => {
      if (typeof options !== "object" || options === null)
        throw new TypeError("responses.save: options must be an object");
      const revision = revisionOf(revisionId);
      const isNew = options.id === undefined;
      const before = isNew ? null : live(options.id);
      const version = before === null ? 0 : x.versionOf(options.version);
      if (before !== null && before.revision_id !== revision.id)
        x.fail("CONFLICT", t.revisionChange);
      if (before !== null && before.completed_at !== null)
        x.fail("CONFLICT", t.completed);
      const template = x.stores.template.get(revision.templateId);
      if (before === null) {
        if (template === undefined)
          x.fail("NOT_FOUND", x.texts.templates.notFound);
        else if (template.status !== "active")
          x.fail("CONFLICT", x.texts.templates.passive);
      }

      const issues: FieldIssue[] = [];
      const issue = (field: string, message: string): void => {
        issues.push({ field, message });
      };
      // The response's own parts.
      const owner =
        options.owner === undefined
          ? refOf(before?.owner_type, before?.owner_id)
          : options.owner;
      if (owner !== null && !isRecordRef(owner)) issue("owner", t.ownerInvalid);
      const target =
        options.target === undefined
          ? refOf(before?.target_type, before?.target_id)
          : options.target;
      if (target !== null && !isRecordRef(target))
        issue("target", t.targetInvalid);
      const targetType = template?.target_type as string | null | undefined;
      if (
        options.target !== undefined &&
        target !== null &&
        isRecordRef(target) &&
        typeof targetType === "string" &&
        target.type !== targetType
      )
        issue("target", fillText(t.targetTypeMismatch, { type: targetType }));
      const filledAt =
        options.filledAt ??
        (before?.filled_at as string | undefined) ??
        x.data.now();
      if (!isInstant(filledAt)) issue("filledAt", t.filledAtInvalid);
      const filledBy =
        options.filledBy === undefined
          ? ((before?.filled_by as string | null | undefined) ?? null)
          : options.filledBy;
      if (filledBy !== null && !isId(filledBy))
        issue("filledBy", t.filledByInvalid);

      // The answers and notes, each against its field.
      const fields = new Map(
        revision.fields.map((field) => [field.code, field])
      );
      const given = new Map<string, AnswerValue | null>();
      if (
        typeof answers !== "object" ||
        answers === null ||
        Array.isArray(answers)
      ) {
        issue("answers", x.texts.common.invalid);
      } else {
        for (const [code, raw] of Object.entries(answers)) {
          const field = fields.get(code);
          if (field === undefined) {
            issue(
              `answers.${code}`,
              fillText(x.texts.answers.unknownField, { code })
            );
            continue;
          }
          const checked = checkAnswer(field, raw, x.texts);
          if (checked.ok) given.set(code, checked.value);
          else if (checked.issues === undefined)
            issue(`answers.${code}`, checked.message);
          // A table names each refused cell (`answers.<code>.<row>.<column>`).
          else
            for (const cell of checked.issues)
              issue(`answers.${code}.${cell.field}`, cell.message);
        }
      }
      const notes = new Map<string, string>();
      const rawNotes = options.notes ?? {};
      if (
        typeof rawNotes !== "object" ||
        rawNotes === null ||
        Array.isArray(rawNotes)
      ) {
        issue("notes", x.texts.common.invalid);
      } else {
        for (const [code, raw] of Object.entries(rawNotes)) {
          if (!fields.has(code)) {
            issue(
              `notes.${code}`,
              fillText(x.texts.answers.unknownField, { code })
            );
            continue;
          }
          if (raw === null) {
            notes.set(code, "");
            continue;
          }
          if (typeof raw !== "string" || raw.trim().length > LIMITS.note) {
            issue(
              `notes.${code}`,
              fillText(x.texts.answers.noteInvalid, { max: LIMITS.note })
            );
            continue;
          }
          notes.set(code, raw.trim());
        }
      }
      // What each field will hold: the answers named, their notes, and with quick entry the
      // normal ones. A note belongs to an answer: clearing the answer clears it as well.
      const stored =
        before === null ? {} : readAnswers(before, revision.fields);
      const plan: { field: Field; value: AnswerValue | null; note: string }[] =
        [];
      for (const field of revision.fields) {
        const code = field.code;
        const kept = own(stored, code);
        const hasNote = notes.has(code);
        let value: AnswerValue | null | undefined = given.has(code)
          ? given.get(code)
          : undefined;
        if (
          value === undefined &&
          options.fillNormal === true &&
          kept === undefined
        )
          value = normalValue(field);
        if (value === undefined && !hasNote) continue;
        const next = value === undefined ? (kept?.value ?? null) : value;
        const note = hasNote ? (notes.get(code) as string) : (kept?.note ?? "");
        if (next === null && hasNote && note !== "")
          issue(
            `notes.${code}`,
            fillText(x.texts.answers.noteWithoutAnswer, { label: field.label })
          );
        plan.push({ field, value: next, note: next === null ? "" : note });
      }
      x.refuseAll(issues, t.saveFailed);

      // The response row, with its answers where it keeps them itself.
      const together = isTogether(before);
      const next = new Map(Object.entries(stored));
      for (const { field, value, note } of plan)
        if (value === null) next.delete(field.code);
        else
          next.set(field.code, {
            fieldCode: field.code,
            kind: field.kind,
            value,
            normal: answerNormal(field, value),
            note,
          });
      const values = {
        ...(together ? { answers: packAnswers(Object.fromEntries(next)) } : {}),
        owner_type: owner?.type ?? null,
        owner_id: owner?.id ?? null,
        target_type: target?.type ?? null,
        target_id: target?.id ?? null,
        filled_at: filledAt,
        filled_by: filledBy,
      };
      const row =
        before === null
          ? x.stores.response.insert({
              template_id: revision.templateId,
              revision_id: revision.id,
              completed_at: null,
              ...values,
            })
          : x.stores.response.update(before.id as string, version, values);
      const responseId = row.id as string;

      const answered: AnsweredField[] = [];
      let written = false;
      for (const { field, value, note } of plan) {
        const previous = own(stored, field.code)?.value ?? null;
        const moved =
          previous === null || value === null
            ? previous !== value
            : !sameValue(previous, value);
        if (!together && writeAnswer(responseId, field, value, note))
          written = true;
        if (moved)
          answered.push({
            code: field.code,
            section: field.section,
            kind: field.kind,
            value,
            previous,
            normal: value === null ? null : answerNormal(field, value),
          });
      }
      // Answers are the response's parts: a save that changed only them moves its version too.
      if (written && before !== null && row.version === before.version)
        x.touch(x.stores.response, row);
      x.emit(eventOf("dynamicform.response.saved", row));
      if (answered.length > 0)
        x.emit({
          type: "dynamicform.response.answered",
          responseId: row.id as ResponseId,
          templateId: revision.templateId,
          templateCode: revision.code,
          revisionId: revision.id,
          owner: refOf(row.owner_type, row.owner_id),
          target: refOf(row.target_type, row.target_id),
          answers: answered,
        });
      return detailOf(listRow(responseId) as ResponseListRow);
    });

  const get = (id: ResponseId): ResponseDetail | null => {
    const row = typeof id === "string" ? listRow(id) : undefined;
    return row === undefined ? null : detailOf(row);
  };

  /** A limit the caller gave, checked against `max`. */
  const limitOf = (value: unknown, fallback: number, max: number): number => {
    const limit = value ?? fallback;
    if (
      !Number.isInteger(limit) ||
      (limit as number) < 1 ||
      (limit as number) > max
    )
      x.fail("INVALID", fillText(t.limitInvalid, { max }), "limit");
    return limit as number;
  };

  const list = (filter: ResponseListInput = {}): ResponseRow[] => {
    const where = ["r.deleted_at IS NULL"];
    const params: string[] = [];
    if (filter.owner !== undefined) {
      where.push("r.owner_type = ? AND r.owner_id = ?");
      params.push(filter.owner.type, filter.owner.id);
    }
    if (filter.target !== undefined) {
      where.push("r.target_type = ? AND r.target_id = ?");
      params.push(filter.target.type, filter.target.id);
    }
    if (filter.templateId !== undefined) {
      where.push("r.template_id = ?");
      params.push(filter.templateId);
    }
    if (filter.completed !== undefined)
      where.push(`r.completed_at IS ${filter.completed ? "NOT NULL" : "NULL"}`);
    const limit = limitOf(filter.limit, LIMITS.listDefault, LIMITS.list);
    const { offset = 0 } = filter;
    if (!Number.isSafeInteger(offset) || offset < 0)
      x.fail("INVALID", t.offsetInvalid, "offset");
    return x
      .all<ResponseListRow>(
        `${RESPONSE_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${LATEST_FILLED} LIMIT ${String(limit)} OFFSET ${String(offset)}`,
        ...params
      )
      .map(toRow);
  };

  const validationOf = (row: ResponseListRow): Validation => {
    const { fields } = revisionOf(row.revision_id);
    return validateAnswers(fields, readAnswers(row, fields), x.texts);
  };

  const validate = (id: ResponseId): Validation => validationOf(live(id));

  const complete = (id: ResponseId, version: number): ResponseDetail =>
    x.data.transaction(() => {
      const row = live(id);
      const checked = x.versionOf(version);
      if (row.completed_at !== null) x.fail("CONFLICT", t.alreadyCompleted);
      x.assertVersion(row, checked);
      const validation = validationOf(row);
      x.refuseAll(validation.issues, t.saveFailed);
      const updated = x.stores.response.update(row.id as string, checked, {
        completed_at: x.data.now(),
      });
      x.emit(eventOf("dynamicform.response.completed", updated));
      return detailOf(listRow(row.id as string) as ResponseListRow);
    });

  const reopen = (
    id: ResponseId,
    version: number,
    reason?: string
  ): ResponseDetail =>
    x.data.transaction(() => {
      const row = live(id);
      const checked = x.versionOf(version);
      if (row.completed_at === null) x.fail("CONFLICT", t.notCompleted);
      const updated = x.stores.response.update(
        row.id as string,
        checked,
        { completed_at: null },
        { reason: typeof reason === "string" ? reason : null }
      );
      x.emit(eventOf("dynamicform.response.reopened", updated));
      return detailOf(listRow(row.id as string) as ResponseListRow);
    });

  const remove = (id: ResponseId, version: number): void => {
    x.data.transaction(() => {
      const row = live(id);
      const checked = x.versionOf(version);
      if (row.completed_at !== null) x.fail("CONFLICT", t.removeCompleted);
      const removed = x.stores.response.remove(row.id as string, checked);
      x.emit(eventOf("dynamicform.response.removed", removed));
    });
  };

  const restore = (id: ResponseId, version: number): ResponseDetail =>
    x.data.transaction(() => {
      const row = typeof id === "string" ? listRow(id, true) : undefined;
      if (row === undefined) return x.fail("NOT_FOUND", t.notFound);
      const restored = x.stores.response.restore(
        row.id as string,
        x.versionOf(version)
      );
      x.emit(eventOf("dynamicform.response.saved", restored));
      return detailOf(listRow(row.id as string) as ResponseListRow);
    });

  /** The live response before `row` on its template about its target, or undefined. */
  const previousRow = (row: ResponseListRow): ResponseListRow | undefined => {
    if (row.target_type === null || row.target_id === null) return undefined;
    return x.get<ResponseListRow>(
      `${RESPONSE_SELECT}
        WHERE r.deleted_at IS NULL AND r.template_id = ? AND r.target_type = ? AND r.target_id = ?
          AND (r.filled_at < ? OR (r.filled_at = ? AND r.id < ?))
        ORDER BY ${LATEST_FILLED} LIMIT 1`,
      row.template_id as string,
      row.target_type as string,
      row.target_id as string,
      row.filled_at as string,
      row.filled_at as string,
      row.id as string
    );
  };

  const previous = (id: ResponseId): ResponseDetail | null => {
    const before = previousRow(live(id));
    return before === undefined ? null : detailOf(before);
  };

  const compare = (id: ResponseId): Comparison => {
    const row = live(id);
    const current = detailOf(row);
    const before = previousRow(row);
    const earlier = before === undefined ? null : detailOf(before);
    return {
      responseId: current.id,
      previousId: earlier?.id ?? null,
      fields: compareAnswers(
        current.revision.fields,
        current.answers,
        earlier?.answers ?? null,
        earlier?.revision.fields
      ),
    };
  };

  /** One answer of a response, without reading the others' rows. */
  const answerOf = (row: Row, code: string): Answer | undefined => {
    if (isTogether(row))
      return own(
        unpackAnswers(row.answers, revisionOf(row.revision_id).fields),
        code
      );
    const stored = x.stores.answer.get(answerId(row.id as string, code));
    return stored === undefined ? undefined : readOne(stored);
  };

  const history = (input: HistoryInput): HistoryPoint[] => {
    const limit = limitOf(input.limit, LIMITS.historyDefault, LIMITS.list);
    if (!isRecordRef(input.target))
      x.fail("INVALID", t.targetInvalid, "target");
    const rows = x.all<ResponseListRow>(
      `SELECT r.id, r.filled_at, r.revision_id, r.answers, v.revision_no AS revision_no
         FROM dynamicform_response r JOIN dynamicform_revision v ON v.id = r.revision_id
        WHERE r.deleted_at IS NULL AND r.template_id = ? AND r.target_type = ? AND r.target_id = ?
        ORDER BY ${LATEST_FILLED}`,
      input.templateId,
      input.target.type,
      input.target.id
    );
    const points: HistoryPoint[] = [];
    for (const row of rows) {
      if (points.length === limit) break;
      const answer = answerOf(row, input.fieldCode);
      if (answer === undefined) continue;
      points.push({
        responseId: row.id as ResponseId,
        revisionNo: row.revision_no,
        filledAt: row.filled_at as string,
        answer,
      });
    }
    return points;
  };

  const requirement = (context: FormRequirementContext): boolean | string => {
    const params = context.params ?? {};
    const code = typeof params.template === "string" ? params.template : null;
    const mustComplete = params.completed === true;
    const where = [
      "r.deleted_at IS NULL",
      "r.owner_type = ?",
      "r.owner_id = ?",
    ];
    const values = [context.subjectType, context.subjectId];
    if (code !== null) {
      where.push(
        "r.template_id IN (SELECT id FROM dynamicform_template WHERE code_key = ? AND deleted_at IS NULL)"
      );
      values.push(uniqueKey(code));
    }
    const rows = x.all<ResponseListRow>(
      `${RESPONSE_SELECT} WHERE ${where.join(" AND ")} ORDER BY r.filled_at, r.id`,
      ...values
    );
    if (code !== null && rows.length === 0) {
      const named = x.get<{ name: string }>(
        "SELECT name FROM dynamicform_template WHERE code_key = ? AND deleted_at IS NULL",
        uniqueKey(code)
      );
      return fillText(t.missingForm, { template: named?.name ?? code });
    }
    for (const row of rows) {
      const validation = validationOf(row);
      if (!validation.ok)
        return fillText(t.incomplete, {
          template: row.revision_name,
          fields: validation.missing
            .map((field) => field.label)
            .join(x.texts.common.listSeparator),
        });
      if (mustComplete && row.completed_at === null)
        return fillText(t.notCompletedForm, { template: row.revision_name });
    }
    return true;
  };

  /** The template's revision in force on a day (default today), read, or the refusal. */
  const inForce = (templateId: unknown, day: string = x.today()): Revision => {
    const template =
      typeof templateId === "string"
        ? x.stores.template.get(templateId)
        : undefined;
    if (template === undefined)
      return x.fail("NOT_FOUND", x.texts.templates.notFound);
    if (!isCalendarDate(day)) x.fail("INVALID", t.dayInvalid, "day");
    const row = x.inForceRow(template.id as string, day);
    if (row === undefined)
      return x.fail(
        "CONFLICT",
        fillText(x.texts.templates.noRevisionInForce, {
          template: template.name as string,
          day,
        })
      );
    return x.readRevision(row);
  };

  /** The response a new one takes its answers from; undefined for none. */
  const prefillSource = (
    templateId: string,
    target: RecordRef | null,
    from: ResponseId | undefined,
    filledAt: string | undefined
  ): ResponseListRow | undefined => {
    if (target !== null && !isRecordRef(target))
      x.fail("INVALID", t.targetInvalid, "target");
    if (from !== undefined) {
      const row = live(from);
      if (row.template_id !== templateId)
        x.fail("INVALID", t.prefillTemplate, "from");
      const about = refOf(row.target_type, row.target_id);
      // One record's answers are never written as another's (a client's form, a patient's).
      if (
        target !== null &&
        about !== null &&
        (about.type !== target.type || about.id !== target.id)
      )
        x.fail("INVALID", t.prefillTarget, "from");
      return row;
    }
    if (target === null) return undefined;
    return x.get<ResponseListRow>(
      `${RESPONSE_SELECT}
        WHERE r.deleted_at IS NULL AND r.template_id = ? AND r.target_type = ? AND r.target_id = ?
          ${filledAt === undefined ? "" : "AND r.filled_at <= ?"}
        ORDER BY ${LATEST_FILLED} LIMIT 1`,
      templateId,
      target.type,
      target.id,
      ...(filledAt === undefined ? [] : [filledAt])
    );
  };

  const prefill = (input: PrefillInput): Prefill => {
    if (typeof input !== "object" || input === null)
      throw new TypeError("responses.prefill: the input must be an object");
    const { filledAt } = input;
    if (filledAt !== undefined && !isInstant(filledAt))
      x.fail("INVALID", t.filledAtInvalid, "filledAt");
    const revision = inForce(input.templateId, input.day);
    const row = prefillSource(
      revision.templateId,
      input.target ?? null,
      input.from,
      filledAt
    );
    if (row === undefined)
      return { revision, from: null, answers: {}, skipped: [] };
    const earlier = detailOf(row);
    return {
      revision,
      from: earlier.id,
      ...prefillAnswers(
        revision.fields,
        earlier.answers,
        earlier.revision.fields
      ),
    };
  };

  const start = (input: StartInput): ResponseDetail =>
    x.data.transaction(() => {
      if (typeof input !== "object" || input === null)
        throw new TypeError("responses.start: the input must be an object");
      const { templateId, day, owner, target, filledAt, filledBy } = input;
      const from = input.prefillFrom;
      const parts = {
        ...(target === undefined ? {} : { target }),
        ...(filledAt === undefined ? {} : { filledAt }),
      };
      const { revision, answers } =
        from === undefined
          ? { revision: inForce(templateId, day), answers: {} }
          : prefill({
              templateId,
              ...(day === undefined ? {} : { day }),
              ...(from === "previous" ? {} : { from }),
              ...parts,
            });
      return save(revision.id, answers, {
        ...parts,
        ...(owner === undefined ? {} : { owner }),
        ...(filledBy === undefined ? {} : { filledBy }),
      });
    });

  const previousFor = (input: PreviousInput): ResponseDetail[] => {
    const limit = limitOf(input.limit, LIMITS.previousDefault, LIMITS.previous);
    if (!isRecordRef(input.target))
      x.fail("INVALID", t.targetInvalid, "target");
    const where = [
      "r.deleted_at IS NULL",
      "r.template_id = ?",
      "r.target_type = ?",
      "r.target_id = ?",
    ];
    const params: string[] = [
      input.templateId,
      input.target.type,
      input.target.id,
    ];
    if (input.before !== undefined) {
      const before = live(input.before);
      where.push("(r.filled_at < ? OR (r.filled_at = ? AND r.id < ?))");
      params.push(
        before.filled_at as string,
        before.filled_at as string,
        before.id as string
      );
    }
    return x
      .all<ResponseListRow>(
        `${RESPONSE_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${LATEST_FILLED} LIMIT ${String(limit)}`,
        ...params
      )
      .map(detailOf);
  };

  const missingRequired = (owner: RecordRef): MissingRequired[] => {
    if (!isRecordRef(owner)) x.fail("INVALID", t.ownerInvalid, "owner");
    const rows = x.all<ResponseListRow>(
      `${RESPONSE_SELECT} WHERE r.deleted_at IS NULL AND r.owner_type = ? AND r.owner_id = ?
        ORDER BY r.filled_at, r.id`,
      owner.type,
      owner.id
    );
    const missing: MissingRequired[] = [];
    for (const row of rows) {
      const validation = validationOf(row);
      if (validation.ok) continue;
      missing.push({
        responseId: row.id as ResponseId,
        templateId: row.template_id as TemplateId,
        templateCode: row.revision_code,
        templateName: row.revision_name,
        missing: validation.missing,
      });
    }
    return missing;
  };

  return {
    save,
    get,
    list,
    validate,
    complete,
    reopen,
    remove,
    restore,
    previous,
    compare,
    history,
    requirement,
    start,
    prefill,
    previousFor,
    missingRequired,
  };
};

export { createResponses };
export type { FormRequirementContext, ResponsesPart };
