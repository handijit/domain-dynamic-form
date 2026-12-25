// The pure entry: loads anywhere (main, the data process, a preload, a page). The list below IS
// the entry's public contract; this file holds no logic.
import {
  CODE_PATTERN,
  COLUMN_KINDS,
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
import answerText from "./modules/answer-text";
import checkAnswer from "./modules/check-answer";
import type { AnswerCheck } from "./modules/check-answer";
import checkFields from "./modules/check-fields";
import compareAnswers from "./modules/compare-answers";
import fieldCode from "./modules/field-code";
import fillText from "./modules/fill-text";
import { formChannels, formOperations } from "./modules/form-channels";
import type { FormAction } from "./modules/form-channels";
import formTemplateRecord from "./modules/form-template-record";
import type {
  FormKindField,
  FormOption,
  FormTemplateRecordOptions,
} from "./modules/form-template-record";
import formatNumber from "./modules/format-number";
import invalidFields from "./modules/invalid-fields";
import isAnswered from "./modules/is-answered";
import isDynamicFormError from "./modules/is-dynamic-form-error";
import mergeDynamicFormTexts from "./modules/merge-dynamic-form-texts";
import normalAnswers from "./modules/normal-answers";
import normalText from "./modules/normal-text";
import normalValue from "./modules/normal-value";
import prefillAnswers from "./modules/prefill-answers";
import printAnswers from "./modules/print-answers";
import reviveDynamicFormError from "./modules/revive-dynamic-form-error";
import sameValue from "./modules/same-value";
import validateAnswers from "./modules/validate-answers";
import withUnit from "./modules/with-unit";
import type { DynamicFormEvent, DynamicFormEventType } from "./types/events";
import type { ResponseId, RevisionId, TemplateId } from "./types/ids";
import type {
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
} from "./types/inputs";
import type {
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
} from "./types/model";

export {
  answerNormal,
  answerText,
  checkAnswer,
  checkFields,
  CODE_PATTERN,
  COLUMN_KINDS,
  compareAnswers,
  DYNAMIC_FORM_TEXTS,
  DynamicFormError,
  FIELD_KINDS,
  fieldCode,
  fillText,
  formatNumber,
  formChannels,
  formOperations,
  formTemplateRecord,
  invalidFields,
  isAnswered,
  isDynamicFormError,
  LIMITS,
  mergeDynamicFormTexts,
  normalAnswers,
  normalText,
  normalValue,
  NUMBER_SCALE,
  prefillAnswers,
  printAnswers,
  REF_TYPE_PATTERN,
  reviveDynamicFormError,
  sameValue,
  TEMPLATE_STATUSES,
  validateAnswers,
  withUnit,
};
export type {
  Answer,
  AnswerCheck,
  AnsweredField,
  AnswersInput,
  AnswerValue,
  CellComparison,
  CellValue,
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
  FormAction,
  FormKindField,
  FormOption,
  FormTemplateRecordOptions,
  HistoryInput,
  HistoryPoint,
  MeasurementField,
  MissingRequired,
  NumberField,
  PhotoField,
  Prefill,
  PrefilledAnswers,
  PrefillInput,
  PreviousInput,
  PrintedAnswer,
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
  RowComparison,
  ScaleField,
  Signature,
  SignatureField,
  StartInput,
  TableColumn,
  TableColumnInput,
  TableField,
  TableRow,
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
