import type { ServiceFailure } from "@handijitcom/data";

import DynamicFormError from "../core/DynamicFormError";
import type { DynamicFormErrorCode } from "../core/DynamicFormError";

/** A `DynamicFormError` rebuilt from a failure that crossed a process (data's service client). */
const reviveDynamicFormError = (failure: ServiceFailure): DynamicFormError =>
  new DynamicFormError(failure.message, failure.code as DynamicFormErrorCode, {
    fields: failure.fields,
    details: failure.details,
  });

export default reviveDynamicFormError;
