import { isServiceError } from "@handijitcom/data";

import type DynamicFormError from "../core/DynamicFormError";

/** True for a `DynamicFormError`, also one from another copy of this package or another process. */
const isDynamicFormError = (value: unknown): value is DynamicFormError =>
  isServiceError(value, "DynamicFormError");

export default isDynamicFormError;
