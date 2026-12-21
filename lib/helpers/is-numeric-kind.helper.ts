import type { FieldKind } from "../types/model";

/** Whether a field type's value is a number (a `Qty4`, or a scale's whole number). */
const isNumericKind = (kind: FieldKind): boolean =>
  kind === "number" || kind === "measurement" || kind === "scale";

export default isNumericKind;
