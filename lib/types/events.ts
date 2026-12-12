import type { ResponseId, RevisionId, TemplateId } from "./ids";
import type { AnsweredField, RecordRef } from "./model";

/**
 * What the module tells the program after each write, inside its transaction (data contract
 * §10, `@handijitcom/engine-kit`'s event hooks): an engine follows a completed form, a hook that
 * throws undoes the whole write.
 */
type DynamicFormEvent =
  | {
      readonly type: "dynamicform.template.saved";
      readonly templateId: TemplateId;
      readonly isNew: boolean;
    }
  | {
      readonly type: "dynamicform.template.published";
      readonly templateId: TemplateId;
      readonly revisionId: RevisionId;
      readonly revisionNo: number;
    }
  | {
      readonly type: "dynamicform.template.removed";
      readonly templateId: TemplateId;
    }
  | {
      readonly type:
        | "dynamicform.response.saved"
        | "dynamicform.response.completed"
        | "dynamicform.response.reopened"
        | "dynamicform.response.removed";
      readonly responseId: ResponseId;
      readonly templateId: TemplateId;
      readonly revisionId: RevisionId;
      readonly owner: RecordRef | null;
      readonly target: RecordRef | null;
    }
  | {
      /**
       * After `dynamicform.response.saved`, when the save set or cleared at least one value: the
       * rule hooks' event (engine servis `hook.responseAnswered`: a gas refill within 12 months).
       */
      readonly type: "dynamicform.response.answered";
      readonly responseId: ResponseId;
      readonly templateId: TemplateId;
      readonly templateCode: string;
      readonly revisionId: RevisionId;
      readonly owner: RecordRef | null;
      readonly target: RecordRef | null;
      readonly answers: readonly AnsweredField[];
    };

/** The type names of `DynamicFormEvent`. */
type DynamicFormEventType = DynamicFormEvent["type"];

export type { DynamicFormEvent, DynamicFormEventType };
