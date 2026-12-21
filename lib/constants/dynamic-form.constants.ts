import type { FieldKind, TableColumn, TemplateStatus } from "../types/model";

/** The field types, in the order an editor offers them. */
const FIELD_KINDS: readonly FieldKind[] = Object.freeze([
  "yes_no",
  "choice",
  "number",
  "measurement",
  "scale",
  "text",
  "photo",
  "signature",
  "table",
]);

/** The field types a table's column may be: those that hold one plain value. */
const COLUMN_KINDS: readonly TableColumn["kind"][] = Object.freeze([
  "yes_no",
  "choice",
  "number",
  "measurement",
  "scale",
  "text",
]);

/** Whether a template takes new responses. */
const TEMPLATE_STATUSES: readonly TemplateStatus[] = Object.freeze([
  "active",
  "passive",
]);

/** The bounds every input is held to. */
const LIMITS = Object.freeze({
  /** A template's code. */
  templateCode: 64,
  /** A template's or a revision's name. */
  name: 200,
  /** A template's kind code and a field or option code. */
  code: 64,
  description: 2000,
  /** Fields of one template. */
  fields: 300,
  label: 200,
  section: 100,
  help: 500,
  unit: 32,
  /** Options of one choice field. */
  options: 100,
  /** Decimals a number or a measurement may take (its value is kept at 1/10 000). */
  decimals: 4,
  /** The largest `maxLength` of a text field, and its default. */
  text: 10_000,
  textDefault: 1000,
  /** The largest `maxCount` of a photo field, and its default. */
  photos: 20,
  photosDefault: 10,
  /** A photo's or a signature image's reference. */
  ref: 128,
  signer: 200,
  /** Columns of one table field. */
  columns: 20,
  /** The largest `maxRows` of a table field, and its default. */
  rows: 200,
  rowsDefault: 50,
  /** An answer's note. */
  note: 1000,
  /** The widest a scale may be (`max - min`), and the farthest its ends may lie from 0. */
  scaleSpan: 1000,
  scaleBound: 1_000_000,
  /** A polymorphic reference's type (`workorder.work_order`). */
  refType: 64,
  /** Rows of one list read, and its default. */
  list: 1000,
  listDefault: 100,
  historyDefault: 50,
  /** Responses `previousFor` reads at most, and its default. */
  previous: 50,
  previousDefault: 3,
});

/** A field, option or kind code: a lower-case letter, then lower-case letters, digits and `_`. */
const CODE_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;

/** A polymorphic reference's type: `<package short name>.<entity>` (data contract §2). */
const REF_TYPE_PATTERN = /^[a-z][a-z0-9]*\.[a-z][a-z0-9_]*$/;

/** The scale a number or a measurement is kept at: 1/10 000 (`Qty4`). */
const NUMBER_SCALE = 4;

export {
  CODE_PATTERN,
  COLUMN_KINDS,
  FIELD_KINDS,
  LIMITS,
  NUMBER_SCALE,
  REF_TYPE_PATTERN,
  TEMPLATE_STATUSES,
};
