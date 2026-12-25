import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import type { Field } from "../types/model";
import answerText from "./answer-text";

/**
 * A field's normal in words: a measurement's band ("%8,5 – %10,5", "10 – 25 mbar", "≤ 100 ppm"), a yes/no's normal
 * answer, a choice's normal options, a scale's lowest normal value ("≥ 3"); empty for a field
 * without a normal (a table's columns have their own).
 */
const normalText = (
  field: Field,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS
): string => {
  switch (field.kind) {
    case "yes_no":
      return field.normal === null
        ? ""
        : answerText(field, field.normal, texts);
    case "choice":
      return field.options
        .filter((option) => option.normal)
        .map((option) => option.label)
        .join(texts.common.listSeparator);
    case "measurement": {
      const { lower, upper } = field;
      if (lower !== null && upper !== null) {
        // A per cent sign belongs to each number; another unit is written once, after both.
        const first = field.unit === "%" ? field : { ...field, unit: "" };
        return `${answerText(first, lower, texts)} – ${answerText(field, upper, texts)}`;
      }
      if (lower !== null) return `≥ ${answerText(field, lower, texts)}`;
      return upper === null ? "" : `≤ ${answerText(field, upper, texts)}`;
    }
    case "scale":
      return field.normalFrom === null ? "" : `≥ ${String(field.normalFrom)}`;
    default:
      return "";
  }
};

export default normalText;
