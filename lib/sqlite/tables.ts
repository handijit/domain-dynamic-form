import { defineTable, schemaTable } from "@handijitcom/data";

const PREFIX = "dynamicform_";

// The module's tables as `@handijitcom/data`'s table registry knows them (data contract §2):
// each one's class, its columns with their types and scales, its folded business keys and the
// fields folded into `search`. The store, the sync and the export archive read these
// declarations; `DYNAMIC_FORM_SCHEMA_SQL` makes the same tables.

const template = defineTable({
  name: "dynamicform_template",
  prefix: PREFIX,
  class: "main",
  columns: {
    code: { type: "text" },
    code_key: { type: "text", businessKey: "code" },
    name: { type: "text" },
    name_sort: { type: "text" },
    kind: { type: "text" },
    target_type: { type: "text", nullable: true },
    owner_kind: { type: "text" },
    target_kind: { type: "text" },
    description: { type: "text" },
    status: { type: "text" },
    fields: { type: "json" },
    parts_changes: { type: "integer" },
  },
  search: ["code", "name"],
  description:
    "A form template: its code, name, kind and the draft field list the next publish makes a revision of.",
});

const revision = defineTable({
  name: "dynamicform_revision",
  prefix: PREFIX,
  class: "ledger",
  columns: {
    template_id: { type: "id", references: "dynamicform_template" },
    revision_no: { type: "integer" },
    code: { type: "text" },
    name: { type: "text" },
    fields: { type: "json" },
    effective_from: { type: "date" },
  },
  description:
    "A published revision of a template: its field list as it was published, never changed; responses are bound to it.",
});

const response = defineTable({
  name: "dynamicform_response",
  prefix: PREFIX,
  class: "main",
  columns: {
    template_id: { type: "id", references: "dynamicform_template" },
    revision_id: { type: "id", references: "dynamicform_revision" },
    owner_type: { type: "text", nullable: true },
    owner_id: { type: "id", nullable: true },
    target_type: { type: "text", nullable: true },
    target_id: { type: "id", nullable: true },
    filled_at: { type: "instant" },
    filled_by: { type: "id", nullable: true },
    completed_at: { type: "instant", nullable: true },
    parts_changes: { type: "integer" },
    answers: { type: "json", nullable: true },
  },
  description:
    "One filling of a revision, about a record it belongs to (owner) and a record it observes (target); its answers stand in `answers` when the program keeps them together, else in `dynamicform_answer`.",
});

const answer = defineTable({
  name: "dynamicform_answer",
  prefix: PREFIX,
  class: "main",
  columns: {
    response_id: { type: "id", references: "dynamicform_response" },
    field_code: { type: "text" },
    kind: { type: "text" },
    value_bool: { type: "boolean", nullable: true },
    value_number: { type: "integer", nullable: true, scale: "qty4" },
    value_int: { type: "integer", nullable: true },
    value_text: { type: "text", nullable: true },
    value_json: { type: "json", nullable: true },
    normal: { type: "boolean", nullable: true },
    note: { type: "text" },
  },
  description:
    "An answer of a response to one field, keyed by (response, field code) through a deterministic id.",
});

/** Every table of the module, in sync order (a referenced table before its referrers). */
const DYNAMIC_FORM_TABLES = Object.freeze({
  template,
  revision,
  response,
  answer,
  schema: schemaTable(PREFIX),
});

export { DYNAMIC_FORM_TABLES };
