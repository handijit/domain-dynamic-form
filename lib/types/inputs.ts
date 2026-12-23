import type { Qty4 } from "@handijitcom/decimal";

import type { ResponseId, TemplateId } from "./ids";
import type { AnswerValue, RecordRef, TemplateStatus } from "./model";

/** What every field input has; the optional parts default to empty and not required. */
type FieldInputBase = {
  readonly code: string;
  readonly label: string;
  readonly section?: string;
  readonly help?: string;
  readonly required?: boolean;
};

/**
 * A table's column as a template editor gives it: a field of a type that holds one plain value
 * (its section, if any, is dropped).
 */
type TableColumnInput =
  | (FieldInputBase & {
      readonly kind: "yes_no";
      /** Default null: no answer is the normal one. */
      readonly normal?: boolean | null;
    })
  | (FieldInputBase & {
      readonly kind: "choice";
      readonly options: readonly {
        readonly code: string;
        readonly label: string;
        /** Default false. */
        readonly normal?: boolean;
      }[];
      /** Default false. */
      readonly multiple?: boolean;
    })
  | (FieldInputBase & {
      readonly kind: "number";
      readonly unit?: string;
      /** 0–4; default 0. */
      readonly decimals?: number;
      readonly min?: Qty4 | null;
      readonly max?: Qty4 | null;
    })
  | (FieldInputBase & {
      readonly kind: "measurement";
      readonly unit?: string;
      /** 0–4; default 0. */
      readonly decimals?: number;
      readonly lower?: Qty4 | null;
      readonly upper?: Qty4 | null;
      readonly min?: Qty4 | null;
      readonly max?: Qty4 | null;
    })
  | (FieldInputBase & {
      readonly kind: "scale";
      readonly min: number;
      readonly max: number;
      readonly minLabel?: string;
      readonly maxLabel?: string;
      readonly normalFrom?: number | null;
    })
  | (FieldInputBase & {
      readonly kind: "text";
      /** Default false. */
      readonly multiline?: boolean;
      /** 1–10 000; default 1 000. */
      readonly maxLength?: number;
    });

/** A field as a template editor gives it; each type's optional parts take their defaults. */
type FieldInput =
  | TableColumnInput
  | (FieldInputBase & {
      readonly kind: "photo";
      /** 1–20; default 10. */
      readonly maxCount?: number;
    })
  | (FieldInputBase & { readonly kind: "signature" })
  | (FieldInputBase & {
      readonly kind: "table";
      /** 1–20; the first one names a row. */
      readonly columns: readonly TableColumnInput[];
      /** 1–200; default 50. */
      readonly maxRows?: number;
    });

/** A template as its editor saves it (`templates.save`). */
type TemplateInput = {
  /** Null for a new template. */
  readonly id: TemplateId | null;
  /** The template's current `version` (optimistic lock); needed with an id. */
  readonly version?: number;
  readonly code: string;
  readonly name: string;
  readonly kind?: string;
  readonly targetType?: string | null;
  /** The kind of owner record it is for (a work order type code); default empty: any. */
  readonly ownerKind?: string;
  /** The kind of target record it observes (an object type code); default empty: any. */
  readonly targetKind?: string;
  readonly description?: string;
  readonly status?: TemplateStatus;
  /** The draft field list, in order. */
  readonly fields: readonly FieldInput[];
};

/** The filter of `templates.list`. */
type TemplateListInput = {
  readonly kind?: string;
  readonly status?: TemplateStatus;
  /** Words of the code or the name, Turkish-folded. */
  readonly query?: string;
};

/**
 * Answers by field code: a value, or null to clear the answer. A text that is empty after
 * trimming, an empty list and a table without a filled row clear it as well.
 */
type AnswersInput = Readonly<Record<string, AnswerValue | null>>;

/** The rest of `responses.save`. */
type ResponseSaveOptions = {
  /** The response to change; omitted for a new one. */
  readonly id?: ResponseId;
  /** The response's current `version` (optimistic lock); needed with `id`. */
  readonly version?: number;
  /** The record the response belongs to; kept when omitted on a change. */
  readonly owner?: RecordRef | null;
  /** The record it observes; kept when omitted on a change. */
  readonly target?: RecordRef | null;
  /** When it was filled (ISO 8601 UTC); default now for a new response, kept on a change. */
  readonly filledAt?: string;
  /** Who filled it (an `access` user or an employee id); kept when omitted on a change. */
  readonly filledBy?: string | null;
  /** Notes by field code; null or empty clears one. */
  readonly notes?: Readonly<Record<string, string | null>>;
  /**
   * Quick entry: every field still without an answer that has one normal answer (a yes/no with
   * its normal, a single choice with exactly one normal option) takes it, so only the out-of-normal
   * answers need typing.
   */
  readonly fillNormal?: boolean;
};

/** The filter of `responses.list`. */
type ResponseListInput = {
  readonly owner?: RecordRef;
  readonly target?: RecordRef;
  readonly templateId?: TemplateId;
  /** Only completed (true) or only open (false) responses. */
  readonly completed?: boolean;
  /** Default 100, at most 1 000. */
  readonly limit?: number;
  /** 1.8: rows left out from the start, to read past the limit a page at a time. Default 0. */
  readonly offset?: number;
};

/** The question of `responses.history`. */
type HistoryInput = {
  readonly templateId: TemplateId;
  readonly target: RecordRef;
  readonly fieldCode: string;
  /** Default 50, at most 1 000. */
  readonly limit?: number;
};

/** What `templates.match` looks for: the record a response is about to be filled for. */
type TemplateMatchInput = {
  /** The owner's kind (a work order type code). */
  readonly ownerKind?: string;
  /** The target's record type (`asset.object`). */
  readonly targetType?: string;
  /** The target's kind (an object type code). */
  readonly targetKind?: string;
  /** Only templates of this kind (`maintenance`, `checklist`). */
  readonly kind?: string;
};

/** The rest of `templates.publish`. */
type PublishOptions = {
  /** The calendar day (`YYYY-MM-DD`) the new revision is in force from; default today. */
  readonly effectiveFrom?: string;
};

/** What `responses.start` opens a response with. */
type StartInput = {
  readonly templateId: TemplateId;
  /** The day whose revision in force is filled (`YYYY-MM-DD`); default today. */
  readonly day?: string;
  readonly owner?: RecordRef | null;
  readonly target?: RecordRef | null;
  readonly filledAt?: string;
  readonly filledBy?: string | null;
  /**
   * Fills the new response with an earlier one's answers (as `responses.prefill` reads them):
   * `previous`, the target's latest one filled by `filledAt`, or a response of the template.
   * Default none.
   */
  readonly prefillFrom?: ResponseId | "previous";
};

/** The question of `responses.prefill`. */
type PrefillInput = {
  readonly templateId: TemplateId;
  /** The record the new response will observe. */
  readonly target?: RecordRef | null;
  /** The response to take the answers from; default the target's latest one. */
  readonly from?: ResponseId;
  /** The day whose revision in force is filled (`YYYY-MM-DD`); default today. */
  readonly day?: string;
  /** Only responses filled by this instant are the target's latest; default every one. */
  readonly filledAt?: string;
};

/** The question of `responses.previousFor`: the earlier responses beside a form. */
type PreviousInput = {
  readonly templateId: TemplateId;
  readonly target: RecordRef;
  /** Only the responses filled before this one (the one on the screen). */
  readonly before?: ResponseId;
  /** Default 3, at most 50. */
  readonly limit?: number;
};

export type {
  AnswersInput,
  FieldInput,
  HistoryInput,
  PrefillInput,
  PreviousInput,
  PublishOptions,
  ResponseListInput,
  ResponseSaveOptions,
  StartInput,
  TableColumnInput,
  TemplateInput,
  TemplateListInput,
  TemplateMatchInput,
};
