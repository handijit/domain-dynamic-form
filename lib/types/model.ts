import type { FieldIssue } from "@handijitcom/data";
import type { Qty4 } from "@handijitcom/decimal";

import type { ResponseId, RevisionId, TemplateId } from "./ids";

/** The field types: yes/no, choice, number, text, bounded measurement, scale, photo, signature. */
type FieldKind =
  | "yes_no"
  | "choice"
  | "number"
  | "text"
  | "measurement"
  | "scale"
  | "photo"
  | "signature";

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

/** A field of a template. */
type Field =
  | YesNoField
  | ChoiceField
  | NumberField
  | MeasurementField
  | ScaleField
  | TextField
  | PhotoField
  | SignatureField;

/** A signature answer. */
type Signature = {
  /** The reference of the signature's image (an attachment id, a content hash). */
  readonly ref: string;
  /** Who signed, as they wrote or the user typed it. */
  readonly signer: string;
  /** When, an ISO 8601 UTC instant. */
  readonly signedAt: string;
};

/**
 * An answer's value, by field type: yes/no a boolean; choice an option code (with `multiple`, a
 * list of them); number and measurement a `Qty4`; scale a whole number; text a string; photo a
 * list of references; signature a `Signature`.
 */
type AnswerValue = boolean | string | number | readonly string[] | Signature;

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
  /** The required fields left empty, in the revision's order. */
  readonly missing: readonly {
    readonly code: string;
    readonly label: string;
  }[];
  /** One issue per missing field (`answers.<code>`), for a form. */
  readonly issues: readonly FieldIssue[];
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
};

/** A response beside the previous response of the same template about the same target. */
type Comparison = {
  readonly responseId: ResponseId;
  readonly previousId: ResponseId | null;
  readonly fields: readonly FieldComparison[];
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
  RecordRef,
  ResponseDetail,
  ResponseRow,
  Revision,
  RevisionSummary,
  ScaleField,
  Signature,
  SignatureField,
  TemplateDetail,
  TemplateRow,
  TemplateStatus,
  TextField,
  Validation,
  YesNoField,
};
