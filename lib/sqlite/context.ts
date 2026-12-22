import { DataError, isId } from "@handijitcom/data";
import type { FieldIssue, Row } from "@handijitcom/data";
import { createStore } from "@handijitcom/data/sqlite";
import type {
  DataContext,
  SqlConnection,
  SqlValue,
  Store,
} from "@handijitcom/data/sqlite";
import { instantToZonedTime } from "@handijitcom/date";

import {
  checkFields,
  DynamicFormError,
  invalidFields,
  LIMITS,
  mergeDynamicFormTexts,
  REF_TYPE_PATTERN,
} from "@handijitcom/domain-dynamic-form";
import type {
  DynamicFormErrorCode,
  DynamicFormEvent,
  DynamicFormTextOverrides,
  DynamicFormTexts,
  Field,
  RecordRef,
  Revision,
  RevisionId,
  TemplateId,
} from "@handijitcom/domain-dynamic-form";

import { DYNAMIC_FORM_TABLES } from "./tables";

/** Options of `createDynamicFormService`. */
type DynamicFormServiceOptions = {
  /**
   * Told of every write inside its transaction (`@handijitcom/engine-kit`'s `events.emit` fits);
   * a hook that throws undoes the write.
   */
  onEvent?: (event: DynamicFormEvent) => void;
  /** The program's words over `DYNAMIC_FORM_TEXTS`. */
  texts?: DynamicFormTextOverrides;
  /**
   * Keeps a new response's answers in one JSON column of its own row instead of a row each (1.6.0): a
   * long form takes about a third of the room. The service reads and writes both; SQL of a program's own
   * that reads `dynamicform_answer` finds nothing of such a response. Default false. A response
   * written before keeps its rows.
   */
  answersTogether?: boolean;
  /** The company's time zone, for "today" (a revision in force); default `Europe/Istanbul`. */
  timeZone?: string;
};

/** A revision row as SQLite keeps it. */
type RevisionRow = {
  id: string;
  template_id: string;
  revision_no: number;
  code: string;
  name: string;
  fields: string;
  created_at: string;
  effective_from: string;
};

/** What every part of the service shares. */
type Internals = {
  readonly data: DataContext;
  readonly db: SqlConnection;
  readonly texts: DynamicFormTexts;
  readonly answersTogether: boolean;
  readonly stores: {
    readonly template: Store;
    readonly revision: Store;
    readonly response: Store;
    readonly answer: Store;
  };
  readonly emit: (event: DynamicFormEvent) => void;
  /** Today in the company's time zone (`YYYY-MM-DD`). */
  readonly today: () => string;
  /** One row of a query, or undefined. */
  readonly get: <T>(sql: string, ...params: SqlValue[]) => T | undefined;
  /** Every row of a query. */
  readonly all: <T>(sql: string, ...params: SqlValue[]) => T[];
  /** A refusal with its sentence. */
  readonly fail: (
    code: DynamicFormErrorCode,
    message: string,
    field?: string
  ) => never;
  /** Throws the collected issues as one `INVALID`, when there are any. */
  readonly refuseAll: (issues: readonly FieldIssue[], fallback: string) => void;
  /** A version the caller gave, checked: a whole number from 1, else `INVALID`. */
  readonly versionOf: (version: unknown) => number;
  /** `VERSION_CONFLICT` as the record store says it, when `given` is not the row's. */
  readonly assertVersion: (row: Row, given: number) => void;
  /**
   * Moves a record's version after a write changed only its parts (a template's revisions, a
   * response's answers), so a copy read before is refused instead of writing over them.
   */
  readonly touch: (store: Store, row: Row) => void;
  /** A revision row read into a `Revision`; refuses one this version cannot read. */
  readonly readRevision: (row: RevisionRow) => Revision;
  /** The revision of an id, or undefined. */
  readonly revisionRow: (id: string) => RevisionRow | undefined;
  /**
   * A template's revision in force on a day: of those in force from that day or before, the
   * one in force from the latest day, the highest number among equals; undefined for none.
   */
  readonly inForceRow: (
    templateId: string,
    day: string
  ) => RevisionRow | undefined;
};

/** The columns a revision is read with. */
const REVISION_COLUMNS =
  "id, template_id, revision_no, code, name, fields, created_at, effective_from";

/**
 * A JSON column's value; undefined for NULL. Every JSON column holds valid JSON (its CHECK), so
 * nothing is left to catch.
 */
const parseJson = (text: unknown): unknown =>
  typeof text === "string" ? (JSON.parse(text) as unknown) : undefined;

/** A stored field list read back; null when this version cannot read it (a newer field type). */
const readFields = (json: string, texts: DynamicFormTexts): Field[] | null => {
  const { fields, issues } = checkFields(parseJson(json), texts, {
    isDraft: true,
  });
  return issues.length === 0 ? fields : null;
};

const makeInternals = (
  data: DataContext,
  options: DynamicFormServiceOptions
): Internals => {
  const texts = mergeDynamicFormTexts(options.texts);
  const { db } = data;
  const fail = (
    code: DynamicFormErrorCode,
    message: string,
    field?: string
  ): never => {
    throw new DynamicFormError(message, code, {
      fields: field === undefined ? [] : [{ field, message }],
    });
  };
  const get = <T>(sql: string, ...params: SqlValue[]) =>
    db.prepare(sql).get(...params) as T | undefined;
  return {
    data,
    db,
    texts,
    answersTogether: options.answersTogether === true,
    stores: {
      template: createStore(data, DYNAMIC_FORM_TABLES.template),
      revision: createStore(data, DYNAMIC_FORM_TABLES.revision),
      response: createStore(data, DYNAMIC_FORM_TABLES.response),
      answer: createStore(data, DYNAMIC_FORM_TABLES.answer),
    },
    emit: (event) => options.onEvent?.(event),
    today: () =>
      instantToZonedTime(
        Date.parse(data.now()),
        options.timeZone === undefined ? {} : { timeZone: options.timeZone }
      ).date,
    get,
    all: <T>(sql: string, ...params: SqlValue[]) =>
      db.prepare(sql).all(...params) as T[],
    fail,
    refuseAll: (issues, fallback) => {
      if (issues.length > 0) throw invalidFields(issues, fallback);
    },
    versionOf: (version) => {
      if (!Number.isInteger(version) || (version as number) < 1)
        fail("INVALID", texts.common.versionRequired, "version");
      return version as number;
    },
    assertVersion: (row, given) => {
      if (row.version !== given)
        throw new DataError(data.texts.versionConflict, "VERSION_CONFLICT", {
          details: { currentVersion: row.version as number },
        });
    },
    touch: (store, row) => {
      store.update(row.id as string, row.version as number, {
        parts_changes: (row.parts_changes as number) + 1,
      });
    },
    readRevision: (row) => {
      const fields = readFields(row.fields, texts);
      if (fields === null) fail("CONFLICT", texts.templates.unreadable);
      return {
        id: row.id as RevisionId,
        templateId: row.template_id as TemplateId,
        revisionNo: row.revision_no,
        code: row.code,
        name: row.name,
        publishedAt: row.created_at,
        effectiveFrom: row.effective_from,
        fields: fields as Field[],
      };
    },
    revisionRow: (id) =>
      get<RevisionRow>(
        `SELECT ${REVISION_COLUMNS} FROM dynamicform_revision WHERE id = ?`,
        id
      ),
    inForceRow: (templateId, day) =>
      get<RevisionRow>(
        `SELECT ${REVISION_COLUMNS} FROM dynamicform_revision
          WHERE template_id = ? AND effective_from <= ?
          ORDER BY effective_from DESC, revision_no DESC, created_at DESC, id DESC
          LIMIT 1`,
        templateId,
        day
      ),
  };
};

/** A polymorphic reference read from its two columns; null when there is none. */
const refOf = (type: unknown, id: unknown): RecordRef | null =>
  typeof type === "string" && typeof id === "string" ? { type, id } : null;

/** Whether a value is a sound polymorphic reference (data contract §2). */
const isRecordRef = (value: unknown): value is RecordRef => {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const { type, id } = value as Record<string, unknown>;
  return (
    typeof type === "string" &&
    type.length <= LIMITS.refType &&
    REF_TYPE_PATTERN.test(type) &&
    isId(id)
  );
};

export {
  isRecordRef,
  makeInternals,
  parseJson,
  readFields,
  refOf,
  REVISION_COLUMNS,
};
export type { DynamicFormServiceOptions, Internals, RevisionRow };
