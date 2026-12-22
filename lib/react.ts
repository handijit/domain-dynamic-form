// The renderer entry: filling a form (the state, its fields, the dialog), reading one response and
// comparing several, on @handijitcom/ui and app-kit's react entry. Import
// `@handijitcom/domain-dynamic-form/styles.css` after ui's and app-kit's stylesheets.
export { AnswerComparison } from "./react/answer-comparison";
export { FormAnswers } from "./react/form-answers";
export { FormFill } from "./react/form-fill";
export { FormFillDialog } from "./react/form-fill-dialog";
export { FormFieldDialog } from "./react/form-field-dialog";
export { FormFieldsEditor } from "./react/form-fields-editor";
export {
  DynamicFormTextsProvider,
  useDynamicFormTexts,
} from "./react/texts-context";
export { useFormFill } from "./react/use-form-fill";

export type { AnswerComparisonProps } from "./react/answer-comparison";
export type { AnswerPorts } from "./react/answer-value";
export type { FormAnswersProps } from "./react/form-answers";
export type { FillPorts, FillSlot, FormFillProps } from "./react/form-fill";
export type { FormFillDialogProps } from "./react/form-fill-dialog";
export type { FormFieldDialogProps } from "./react/form-field-dialog";
export type { FormFieldsEditorProps } from "./react/form-fields-editor";
export type { DynamicFormTextsProviderProps } from "./react/texts-context";
export type {
  FilledValues,
  FormFillOptions,
  FormFillState,
  PastResponse,
} from "./react/use-form-fill";
