import type { FieldIssue } from "@handijitcom/data";

import DynamicFormError from "../core/DynamicFormError";

/** A refusal of several fields at once: the first issue's sentence is the message. */
const invalidFields = (
  issues: readonly FieldIssue[],
  fallback: string
): DynamicFormError =>
  new DynamicFormError(issues[0]?.message ?? fallback, "INVALID", {
    fields: [...issues],
  });

export default invalidFields;
