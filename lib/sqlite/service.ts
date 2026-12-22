import type { DataContext } from "@handijitcom/data/sqlite";

import { makeInternals } from "./context";
import type { DynamicFormServiceOptions } from "./context";
import { createResponses } from "./responses";
import type { ResponsesPart } from "./responses";
import { createTemplates } from "./templates";
import type { TemplatesPart } from "./templates";
import { createSubjectMover } from "./subject-move";
import type { SubjectMover } from "./subject-move";

/** The form engine's service face (`createDynamicFormService`). */
type DynamicFormService = {
  readonly templates: TemplatesPart;
  readonly responses: ResponsesPart;
};

/**
 * The form engine's service face over one file's data context, `migrateDynamicFormSchema`
 * having run. Every write goes through `@handijitcom/data`'s record store (common columns, the
 * optimistic lock, soft delete, the journal) in the context's transaction, and tells `onEvent`
 * inside it; a refusal is a `DynamicFormError` (or data's `DataError` for a version conflict).
 */
const createDynamicFormService = (
  context: DataContext,
  options: DynamicFormServiceOptions = {}
): DynamicFormService & SubjectMover => {
  const internals = makeInternals(context, options);
  return Object.freeze({
    ...createSubjectMover(context),
    templates: Object.freeze(createTemplates(internals)),
    responses: Object.freeze(createResponses(internals)),
  });
};

export { createDynamicFormService };
export type { DynamicFormService, DynamicFormServiceOptions };
