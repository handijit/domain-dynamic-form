import type { AnswerValue, Field } from "../types/model";

/**
 * The one normal answer of a field, for quick entry: a yes/no's `normal`, a single choice's only
 * normal option; undefined for every other field (a measurement has to be measured, a multiple
 * choice or a single one with several normal options has to be picked).
 */
const normalValue = (field: Field): AnswerValue | undefined => {
  if (field.kind === "yes_no") return field.normal ?? undefined;
  if (field.kind === "choice" && !field.multiple) {
    const normal = field.options.filter((option) => option.normal);
    return normal.length === 1 ? normal[0]?.code : undefined;
  }
  return undefined;
};

export default normalValue;
