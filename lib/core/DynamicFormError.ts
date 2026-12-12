import { ServiceError } from "@handijitcom/data";
import type { ServiceErrorOptions } from "@handijitcom/data";

/** Why an operation was refused. */
type DynamicFormErrorCode = "INVALID" | "NOT_FOUND" | "CONFLICT";

/**
 * A refusal with a sentence for the user (`message`, Turkish by default, from the program's
 * texts), a `code` and the fields to correct (`fields`, a form's `FieldIssue`s):
 * `@handijitcom/data`'s `ServiceError`, so the data process's bridge carries it to a screen with
 * its class, code and fields. A programmer's mistake (a wrong type where the types say otherwise) is a
 * `TypeError` instead.
 */
class DynamicFormError extends ServiceError<DynamicFormErrorCode> {
  constructor(
    message: string,
    code: DynamicFormErrorCode,
    options: ServiceErrorOptions = {}
  ) {
    super(message, code, options);
    this.name = "DynamicFormError";
  }
}

export type { DynamicFormErrorCode };
export default DynamicFormError;
