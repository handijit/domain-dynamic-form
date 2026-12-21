import type { FieldIssue } from "@handijitcom/data";
import type { Qty4 } from "@handijitcom/decimal";

import type { ResponseId, RevisionId, TemplateId } from "./ids";

/**
 * The field types: yes/no, choice, number, text, bounded measurement, scale, photo, signature and
 * a table of rows.
 */
type FieldKind =
  | "yes_no"
  | "choice"
  | "number"
  | "text"
  | "measurement"
  | "scale"
  | "photo"
  | "signature"
  | "table";

/** Whether a template can take new responses. */
type TemplateStatus = "active" | "passive";

/** What every field has. */
type FieldBase = {
  /** The field's key, stable across revisions: lower-case letters, digits and `_`. */
  readonly code: string;
  /** What the user reads ("Kilometre", "Fren sesi var mı?"). */
  readonly label: string;
  /** The section the field is shown under; empty for none. */
  readonly section: string;
  /** A hint under the field; empty for none. */
  readonly help: string;
  /** Whether a response is complete only with an answer here. */
  readonly required: boolean;
};

/** A yes or no question; `normal` is the answer that needs no attention (null: none). */
type YesNoField = FieldBase & {
  readonly kind: "yes_no";
  readonly normal: boolean | null;
};

/** One option of a choice field. */
type ChoiceOption = {
  readonly code: string;
  readonly label: string;
  /** Whether picking it is within normal. */
  readonly normal: boolean;
};

/** One option (or, with `multiple`, any number of them) out of a list. */
type ChoiceField = FieldBase & {
  readonly kind: "choice";
  readonly options: readonly ChoiceOption[];
  readonly multiple: boolean;
};

/**
 * A number, kept at 1/10 000 (`Qty4`) whatever it shows; `decimals` (0–4) is how many it takes,
 * `min` and `max` the values it may hold at all.
 */
type NumberField = FieldBase & {
  readonly kind: "number";
  readonly unit: string;
  readonly decimals: number;
  readonly min: Qty4 | null;
  readonly max: Qty4 | null;
};

/**
 * A measured value with its normal band (`lower` … `upper`, at least one of them): a value
 * outside is accepted and marked out of normal. `min` and `max` are the values it may hold at
 * all, as in a number field.
 */
type MeasurementField = FieldBase & {
  readonly kind: "measurement";
  readonly unit: string;
  readonly decimals: number;
  readonly lower: Qty4 | null;
  readonly upper: Qty4 | null;
  readonly min: Qty4 | null;
  readonly max: Qty4 | null;
};

/**
 * A whole number on a scale (`min` … `max`: 1–5, 0–100), with the words at its two ends;
 * `normalFrom` is the lowest value within normal (null: none).
 */
type ScaleField = FieldBase & {
  readonly kind: "scale";
  readonly min: number;
  readonly max: number;
  readonly minLabel: string;
  readonly maxLabel: string;
  readonly normalFrom: number | null;
};

/** Free text, at most `maxLength` characters. */
type TextField = FieldBase & {
  readonly kind: "text";
  readonly multiline: boolean;
  readonly maxLength: number;
};

/** Photos, by the references the program keeps them under (`@handijitcom/domain-attachment`). */
type PhotoField = FieldBase & {
  readonly kind: "photo";
  readonly maxCount: number;
};

/** A signature: the reference of its image, who signed and when. */
type SignatureField = FieldBase & {
  readonly kind: "signature";
};

/**
 * A column of a table field: any field type that holds one plain value, with the same parts,
 * checks and normal as a field of that type. `required`: a response is complete only when every
 * row fills it. A column has no section (always empty).
 */
type TableColumn =
  | YesNoField
  | ChoiceField
  | NumberField
  | MeasurementField
  | ScaleField
  | TextField;

/**
 * Rows under fixed columns (a colour formula's tones: tone no, gram), at most `maxRows` of them.
 * The first column names a row: `compareAnswers` pairs the rows of two answers by it.
 */
type TableField = FieldBase & {
  readonly kind: "table";
  readonly columns: readonly TableColumn[];
  readonly maxRows: number;
};

/** A field of a template. */
type Field =
  | YesNoField
  | ChoiceField
  | NumberField
  | MeasurementField
  | ScaleField
  | TextField
  | PhotoField
  | SignatureField
  | TableField;

/** A signature answer. */
type Signature = {
  /** The reference of the signature's image (an attachment id, a content hash). */
  readonly ref: string;
  /** Who signed, as they wrote or the user typed it. */
  readonly signer: string;
  /** When, an ISO 8601 UTC instant. */
  readonly signedAt: string;
};

/** A table cell's value, by its column's type as an answer's is by its field's. */
type CellValue = boolean | string | number | readonly string[];

/** A row of a table answer: each column's value by its code, null for an empty cell. */
type TableRow = Readonly<Record<string, CellValue | null>>;

/**
 * An answer's value, by field type: yes/no a boolean; choice an option code (with `multiple`, a
 * list of them); number and measurement a `Qty4`; scale a whole number; text a string; photo a
 * list of references; signature a `Signature`; table its rows in the order given.
 */
type AnswerValue = CellValue | Signature | readonly TableRow[];

/** A stored answer. */
type Answer = {
  readonly fieldCode: string;
  readonly kind: FieldKind;
  readonly value: AnswerValue;
  /** Whether it is within normal; null when the field has no normal or says nothing. */
  readonly normal: boolean | null;
  readonly note: string;
};

/** What a polymorphic reference names (data contract §2): `workorder.work_order` and its id. */
type RecordRef = {
  /** `<package short name>.<entity>`. */
  readonly type: string;
  readonly id: string;
};

/** A template as a list shows it. */
type TemplateRow = {
  readonly id: TemplateId;
  readonly version: number;
  readonly code: string;
  readonly name: string;
  /** The program's kind of form (`intake`, `checklist`, `maintenance`); empty for none. */
  readonly kind: string;
  /** The type of record its responses are about (`asset.object`); null for any. */
  readonly targetType: string | null;
  /**
   * The kind of owner record it is filled for (a work order type: `maintenance`); empty for any.
   * `templates.match` reads it.
   */
  readonly ownerKind: string;
  /** The kind of target record it observes (an object type: `split_ac`); empty for any. */
  readonly targetKind: string;
  readonly description: string;
  readonly status: TemplateStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** The latest published revision's number; null before the first publish. */
  readonly revisionNo: number | null;
};

/** A published revision without its fields. */
type RevisionSummary = {
  readonly id: RevisionId;
  readonly templateId: TemplateId;
  readonly revisionNo: number;
  readonly code: string;
  readonly name: string;
  readonly publishedAt: string;
  /** The calendar day (`YYYY-MM-DD`) it is in force from (`templates.revisionInForce`). */
  readonly effectiveFrom: string;
};

/** A published revision: what a response is filled on. */
type Revision = RevisionSummary & {
  readonly fields: readonly Field[];
};

/** A template with its draft fields and its latest revision. */
type TemplateDetail = TemplateRow & {
  /** The draft: what the next publish will make a revision of. */
  readonly fields: readonly Field[];
  readonly latestRevision: RevisionSummary | null;
  /** Whether the draft differs from the latest revision (always true before the first). */
  readonly unpublished: boolean;
};

/** A response as a list shows it. */
type ResponseRow = {
  readonly id: ResponseId;
  readonly version: number;
  readonly templateId: TemplateId;
  readonly revisionId: RevisionId;
  readonly revisionNo: number;
  readonly templateCode: string;
  readonly templateName: string;
  /** The record the response belongs to (a work order); null for none. */
  readonly owner: RecordRef | null;
  /** The record it observes, whose earlier responses it is compared with; null for none. */
  readonly target: RecordRef | null;
  readonly filledAt: string;
  readonly filledBy: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

/** A response with its answers and the revision they were given on. */
type ResponseDetail = ResponseRow & {
  readonly revision: Revision;
  /** The answers by field code. */
  readonly answers: Readonly<Record<string, Answer>>;
  /** The codes of the answers out of normal, in the revision's field order. */
  readonly outOfNormal: readonly string[];
};

/** Whether a response's required fields are answered. */
type Validation = {
  readonly ok: boolean;
  /**
   * The required fields left empty, in the revision's order; a table with a row whose required
   * column is empty as well.
   */
  readonly missing: readonly {
    readonly code: string;
    readonly label: string;
  }[];
  /**
   * One issue per missing field (`answers.<code>`), for a form; a table's empty required cells
   * one each (`answers.<code>.<row>.<column>`, rows from 0).
   */
  readonly issues: readonly FieldIssue[];
};

/** One cell of a table row beside the same cell of the previous answer's row. */
type CellComparison = {
  /** The column's code. */
  readonly code: string;
  readonly label: string;
  readonly kind: FieldKind;
  readonly current: CellValue | null;
  readonly previous: CellValue | null;
  /** False when the column had another type on the revision the previous row was filled on. */
  readonly comparable: boolean;
  readonly changed: boolean;
  /** As `FieldComparison.delta`. */
  readonly delta: number | null;
};

/** One row of a table answer beside the row of the previous answer it is paired with. */
type RowComparison = {
  readonly change: "same" | "changed" | "added" | "removed";
  /** Null for a removed row. */
  readonly current: TableRow | null;
  /** Null for an added row. */
  readonly previous: TableRow | null;
  readonly cells: readonly CellComparison[];
};

/** One field of a response beside the same field of the previous response. */
type FieldComparison = {
  readonly code: string;
  readonly label: string;
  readonly kind: FieldKind;
  readonly current: Answer | null;
  readonly previous: Answer | null;
  /** False when the previous answer was given to a field of another type under the same code. */
  readonly comparable: boolean;
  /** Whether the value differs (both comparable and at least one answered). */
  readonly changed: boolean;
  /**
   * For number, measurement and scale: current minus previous (a `Qty4` for number and
   * measurement); null when either is missing or they are not comparable.
   */
  readonly delta: number | null;
  /**
   * For a comparable table: the current rows in order, then the removed ones, paired by the first
   * column's value (the nth row of a value with the nth); null for every other field.
   */
  readonly rows: readonly RowComparison[] | null;
};

/** A response beside the previous response of the same template about the same target. */
type Comparison = {
  readonly responseId: ResponseId;
  readonly previousId: ResponseId | null;
  readonly fields: readonly FieldComparison[];
};

/** What an earlier response gives a new one (`prefillAnswers`). */
type PrefilledAnswers = {
  /** The answers carried over, by field code. */
  readonly answers: Readonly<Record<string, AnswerValue>>;
  /**
   * The fields whose earlier answer was not carried over whole, in order: a photo or a signature
   * (each belongs to its own day), a field or a column of another type now, a value the field no
   * longer takes.
   */
  readonly skipped: readonly string[];
};

/** An empty form with the answers of an earlier response (`responses.prefill`). */
type Prefill = PrefilledAnswers & {
  /** The revision in force, which the new response is filled on. */
  readonly revision: Revision;
  /** The response the answers come from; null when there is none. */
  readonly from: ResponseId | null;
};

/** A field and its answer in words, as a printout lists it (`printAnswers`). */
type PrintedAnswer = {
  readonly code: string;
  readonly label: string;
  readonly section: string;
  /** The answer in words (a table's rows on one line); "–" for a field left unanswered. */
  readonly value: string;
  /** A table field's columns and its rows in words, a text per column; null for other fields. */
  readonly table: {
    readonly columns: readonly {
      readonly code: string;
      readonly label: string;
      /** Whether its cells are numbers (a printout aligns them to the end). */
      readonly isNumeric: boolean;
    }[];
    readonly rows: readonly (readonly string[])[];
  } | null;
};

/** One point of a field's history. */
type HistoryPoint = {
  readonly responseId: ResponseId;
  readonly revisionNo: number;
  readonly filledAt: string;
  readonly answer: Answer;
};

/** A live response of an owner with required fields still empty (`responses.missingRequired`). */
type MissingRequired = {
  readonly responseId: ResponseId;
  readonly templateId: TemplateId;
  readonly templateCode: string;
  readonly templateName: string;
  readonly missing: readonly {
    readonly code: string;
    readonly label: string;
  }[];
};

/** One answer a `dynamicform.response.answered` event names. */
type AnsweredField = {
  readonly code: string;
  readonly section: string;
  readonly kind: FieldKind;
  /** The new value; null when the save cleared it. */
  readonly value: AnswerValue | null;
  /** The value before; null when there was none. */
  readonly previous: AnswerValue | null;
  readonly normal: boolean | null;
};

export type {
  Answer,
  AnsweredField,
  AnswerValue,
  CellComparison,
  CellValue,
  ChoiceField,
  ChoiceOption,
  Comparison,
  Field,
  FieldBase,
  FieldComparison,
  FieldKind,
  HistoryPoint,
  MeasurementField,
  MissingRequired,
  NumberField,
  PhotoField,
  Prefill,
  PrefilledAnswers,
  PrintedAnswer,
  RecordRef,
  ResponseDetail,
  ResponseRow,
  Revision,
  RevisionSummary,
  RowComparison,
  ScaleField,
  Signature,
  SignatureField,
  TableColumn,
  TableField,
  TableRow,
  TemplateDetail,
  TemplateRow,
  TemplateStatus,
  TextField,
  Validation,
  YesNoField,
};
