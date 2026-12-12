// The pure entry: loads anywhere (main, the data process, a preload, a page). The list below IS
// the entry's public contract; this file holds no logic.
import {
  CODE_PATTERN,
  FIELD_KINDS,
  LIMITS,
  NUMBER_SCALE,
  REF_TYPE_PATTERN,
  TEMPLATE_STATUSES,
} from "./constants/dynamic-form.constants";
import { DYNAMIC_FORM_TEXTS } from "./constants/texts.constants";
import type {
  DynamicFormTextOverrides,
  DynamicFormTexts,
} from "./constants/texts.constants";
import DynamicFormError from "./core/DynamicFormError";
import type { DynamicFormErrorCode } from "./core/DynamicFormError";
import answerNormal from "./modules/answer-normal";
import checkAnswer from "./modules/check-answer";
import type { AnswerCheck } from "./modules/check-answer";
import checkFields from "./modules/check-fields";
import compareAnswers from "./modules/compare-answers";
import fillText from "./modules/fill-text";
import formatNumber from "./modules/format-number";
import invalidFields from "./modules/invalid-fields";
import isAnswered from "./modules/is-answered";
import isDynamicFormError from "./modules/is-dynamic-form-error";
import mergeDynamicFormTexts from "./modules/merge-dynamic-form-texts";
import normalAnswers from "./modules/normal-answers";
import normalValue from "./modules/normal-value";
import reviveDynamicFormError from "./modules/revive-dynamic-form-error";
import sameValue from "./modules/same-value";
import validateAnswers from "./modules/validate-answers";
import type { DynamicFormEvent, DynamicFormEventType } from "./types/events";
import type { ResponseId, RevisionId, TemplateId } from "./types/ids";
import type {
  AnswersInput,
  FieldInput,
  HistoryInput,
  PreviousInput,
  PublishOptions,
  ResponseListInput,
  ResponseSaveOptions,
  StartInput,
  TemplateInput,
  TemplateListInput,
  TemplateMatchInput,
} from "./types/inputs";
import type {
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
} from "./types/model";

export {
  answerNormal,
  checkAnswer,
  checkFields,
  CODE_PATTERN,
  compareAnswers,
  DYNAMIC_FORM_TEXTS,
  DynamicFormError,
  FIELD_KINDS,
  fillText,
  formatNumber,
  invalidFields,
  isAnswered,
  isDynamicFormError,
  LIMITS,
  mergeDynamicFormTexts,
  normalAnswers,
  normalValue,
  NUMBER_SCALE,
  REF_TYPE_PATTERN,
  reviveDynamicFormError,
  sameValue,
  TEMPLATE_STATUSES,
  validateAnswers,
};
export type {
  Answer,
  AnswerCheck,
  AnsweredField,
  AnswersInput,
  AnswerValue,
  ChoiceField,
  ChoiceOption,
  Comparison,
  DynamicFormErrorCode,
  DynamicFormEvent,
  DynamicFormEventType,
  DynamicFormTextOverrides,
  DynamicFormTexts,
  Field,
  FieldBase,
  FieldComparison,
  FieldInput,
  FieldKind,
  HistoryInput,
  HistoryPoint,
  MeasurementField,
  MissingRequired,
  NumberField,
  PhotoField,
  PreviousInput,
  PublishOptions,
  RecordRef,
  ResponseDetail,
  ResponseId,
  ResponseListInput,
  ResponseRow,
  ResponseSaveOptions,
  Revision,
  RevisionId,
  RevisionSummary,
  ScaleField,
  Signature,
  SignatureField,
  StartInput,
  TemplateDetail,
  TemplateId,
  TemplateInput,
  TemplateListInput,
  TemplateMatchInput,
  TemplateRow,
  TemplateStatus,
  TextField,
  Validation,
  YesNoField,
};
