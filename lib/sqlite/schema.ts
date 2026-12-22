import {
  COMMON_COLUMNS_SQL,
  migrateModule,
  moduleSchemaVersion,
  SEARCH_COLUMN_SQL,
} from "@handijitcom/data/sqlite";
import type {
  ModuleStep,
  SqlConnection,
  Transaction,
} from "@handijitcom/data/sqlite";

import { DYNAMIC_FORM_TABLES } from "./tables";

/**
 * The module's tables as the first step makes them (data contract §2–§6; declared in
 * `DYNAMIC_FORM_TABLES`).
 *
 * - Every table carries the common columns: a UUIDv7 `id`, `version` (the optimistic lock only;
 *   a template's published revision is `revision_no`), ISO 8601 `created_at` and `updated_at`,
 *   `deleted_at` for a soft delete.
 * - A template's code is unique among live templates through its folded key (`uniqueKey`),
 *   never `COLLATE NOCASE`. Its draft field list is JSON; a publish copies it into an
 *   unchangeable `dynamicform_revision` row (ledger class) in force from `effective_from`. Two
 *   offline publishes on two nodes may give the same `revision_no` twice; both stay, ordered by
 *   when they were published, and responses bind to a revision's id, never its number.
 * - A template's `name_sort` is the name's Turkish sort key (`@handijitcom/tr`'s `sortKeyTr`,
 *   whose binary order is `compareTr`'s): the lists walk it.
 * - `parts_changes` counts the writes that changed only a record's parts (a template's published
 *   revisions, a response's answers): each one moves the record's `version`, so a record read
 *   before is refused (`VERSION_CONFLICT`) instead of writing over them.
 * - A response's owner and target are polymorphic (`<type>`, `<id>`: `workorder.work_order`,
 *   `asset.object`): the module depends on no package that owns them.
 * - An answer's id is derived from its response and field code, so the same answer written on
 *   two nodes is one row a sync merges; a live answer per (response, field) is held by a unique
 *   index as well. A number or a measurement is `Qty4` (`value_number`), a scale a plain whole
 *   number (`value_int`).
 */
const DYNAMIC_FORM_SCHEMA_SQL = `
CREATE TABLE dynamicform_template (
  ${COMMON_COLUMNS_SQL},
  code TEXT NOT NULL,
  code_key TEXT NOT NULL,
  name TEXT NOT NULL,
  name_sort TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  target_type TEXT CHECK (target_type IS NULL OR length(target_type) BETWEEN 3 AND 64),
  owner_kind TEXT NOT NULL DEFAULT '',
  target_kind TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'passive')),
  fields TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(fields) AND json_type(fields) = 'array'),
  parts_changes INTEGER NOT NULL DEFAULT 0 CHECK (parts_changes >= 0),
  ${SEARCH_COLUMN_SQL}
);
CREATE UNIQUE INDEX dynamicform_template_code_idx ON dynamicform_template (code_key) WHERE deleted_at IS NULL;
CREATE INDEX dynamicform_template_kind_idx ON dynamicform_template (kind) WHERE deleted_at IS NULL;
CREATE INDEX dynamicform_template_owner_kind_idx ON dynamicform_template (owner_kind, target_kind) WHERE deleted_at IS NULL;

CREATE TABLE dynamicform_revision (
  ${COMMON_COLUMNS_SQL},
  template_id TEXT NOT NULL REFERENCES dynamicform_template (id),
  revision_no INTEGER NOT NULL CHECK (revision_no >= 1),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  fields TEXT NOT NULL CHECK (json_valid(fields) AND json_type(fields) = 'array'),
  effective_from TEXT NOT NULL CHECK (length(effective_from) = 10)
);
CREATE INDEX dynamicform_revision_template_idx ON dynamicform_revision (template_id, revision_no, created_at, id);
CREATE INDEX dynamicform_revision_in_force_idx ON dynamicform_revision (template_id, effective_from);

CREATE TABLE dynamicform_response (
  ${COMMON_COLUMNS_SQL},
  template_id TEXT NOT NULL REFERENCES dynamicform_template (id),
  revision_id TEXT NOT NULL REFERENCES dynamicform_revision (id),
  owner_type TEXT,
  owner_id TEXT,
  target_type TEXT,
  target_id TEXT,
  filled_at TEXT NOT NULL,
  filled_by TEXT,
  completed_at TEXT,
  parts_changes INTEGER NOT NULL DEFAULT 0 CHECK (parts_changes >= 0),
  CHECK ((owner_type IS NULL) = (owner_id IS NULL)),
  CHECK ((target_type IS NULL) = (target_id IS NULL))
);
CREATE INDEX dynamicform_response_owner_idx ON dynamicform_response (owner_type, owner_id) WHERE deleted_at IS NULL;
CREATE INDEX dynamicform_response_target_idx ON dynamicform_response (target_type, target_id, template_id, filled_at, id) WHERE deleted_at IS NULL;
CREATE INDEX dynamicform_response_template_idx ON dynamicform_response (template_id, filled_at, id) WHERE deleted_at IS NULL;
CREATE INDEX dynamicform_response_revision_idx ON dynamicform_response (revision_id);

CREATE TABLE dynamicform_answer (
  ${COMMON_COLUMNS_SQL},
  response_id TEXT NOT NULL REFERENCES dynamicform_response (id),
  field_code TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('yes_no', 'choice', 'number', 'text', 'measurement', 'scale', 'photo', 'signature')),
  value_bool INTEGER CHECK (value_bool IS NULL OR value_bool IN (0, 1)),
  value_number INTEGER,
  value_int INTEGER,
  value_text TEXT,
  value_json TEXT CHECK (value_json IS NULL OR json_valid(value_json)),
  normal INTEGER CHECK (normal IS NULL OR normal IN (0, 1)),
  note TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX dynamicform_answer_field_idx ON dynamicform_answer (response_id, field_code) WHERE deleted_at IS NULL;
`;

/**
 * The second step: an answer may be a table's. SQLite cannot change a CHECK in place, so the
 * answers' table is made anew with the wider one and every row (removed ones too) carried over as
 * it is, in its order; nothing refers to an answer, so no foreign key moves.
 */
const TABLE_ANSWER_SQL = `
CREATE TABLE dynamicform_answer_v2 (
  ${COMMON_COLUMNS_SQL},
  response_id TEXT NOT NULL REFERENCES dynamicform_response (id),
  field_code TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('yes_no', 'choice', 'number', 'text', 'measurement', 'scale', 'photo', 'signature', 'table')),
  value_bool INTEGER CHECK (value_bool IS NULL OR value_bool IN (0, 1)),
  value_number INTEGER,
  value_int INTEGER,
  value_text TEXT,
  value_json TEXT CHECK (value_json IS NULL OR json_valid(value_json)),
  normal INTEGER CHECK (normal IS NULL OR normal IN (0, 1)),
  note TEXT NOT NULL DEFAULT ''
);
INSERT INTO dynamicform_answer_v2
  (id, version, created_at, updated_at, deleted_at, response_id, field_code, kind,
   value_bool, value_number, value_int, value_text, value_json, normal, note)
  SELECT id, version, created_at, updated_at, deleted_at, response_id, field_code, kind,
         value_bool, value_number, value_int, value_text, value_json, normal, note
    FROM dynamicform_answer ORDER BY rowid;
DROP TABLE dynamicform_answer;
ALTER TABLE dynamicform_answer_v2 RENAME TO dynamicform_answer;
CREATE UNIQUE INDEX dynamicform_answer_field_idx ON dynamicform_answer (response_id, field_code) WHERE deleted_at IS NULL;
`;

/** The third step: a response may keep its answers in its own row (`answersTogether`). */
const ANSWERS_TOGETHER_SQL = `
ALTER TABLE dynamicform_response ADD COLUMN answers TEXT CHECK (answers IS NULL OR json_valid(answers));
`;

/**
 * Every step, in order: step `n` takes the tables from version `n - 1` to `n`. A step a file may
 * have run never changes: a new one follows it.
 */
const DYNAMIC_FORM_SCHEMA_STEPS: readonly ModuleStep[] = [
  DYNAMIC_FORM_SCHEMA_SQL,
  TABLE_ANSWER_SQL,
  ANSWERS_TOGETHER_SQL,
];

/** The version this package's service expects. */
const DYNAMIC_FORM_SCHEMA_VERSION = DYNAMIC_FORM_SCHEMA_STEPS.length;

/**
 * Brings the module's tables to `DYNAMIC_FORM_SCHEMA_VERSION` in one transaction, recorded in
 * `dynamicform_schema` (`@handijitcom/data`'s `migrateModule`), after `migrateDataTables`.
 * Idempotent; a file whose tables are newer throws `SchemaTooNewError` and stays untouched.
 */
const migrateDynamicFormSchema = (
  db: SqlConnection,
  options: { transaction?: Transaction } = {}
): { from: number; to: number } =>
  migrateModule(db, {
    name: "dynamicform",
    steps: DYNAMIC_FORM_SCHEMA_STEPS,
    ...(options.transaction === undefined
      ? {}
      : { transaction: options.transaction }),
  });

/** The version recorded in `dynamicform_schema`, 0 before the first migration. */
const dynamicFormSchemaVersion = (db: SqlConnection): number =>
  moduleSchemaVersion(db, "dynamicform");

/**
 * The module as an engine's migration chain takes it (`@handijitcom/engine-kit`'s
 * `defineEngineModule`, ORTAK §8): every engine declares it from here, so its name, layer, tables
 * and steps never drift between engines. It references no other module's tables (`after` is
 * empty).
 */
const DYNAMIC_FORM_MODULE = Object.freeze({
  name: "dynamicform",
  layer: "domain",
  tables: Object.freeze(Object.values(DYNAMIC_FORM_TABLES)),
  steps: DYNAMIC_FORM_SCHEMA_STEPS,
  after: Object.freeze([]),
} as const);

export {
  DYNAMIC_FORM_MODULE,
  DYNAMIC_FORM_SCHEMA_SQL,
  DYNAMIC_FORM_SCHEMA_STEPS,
  DYNAMIC_FORM_SCHEMA_VERSION,
  dynamicFormSchemaVersion,
  migrateDynamicFormSchema,
};
