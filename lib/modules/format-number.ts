import { toDecimalText } from "@handijitcom/decimal";

import { NUMBER_SCALE } from "../constants/dynamic-form.constants";

/** A `Qty4` as Turkish text for a sentence: a comma, no grouping (`12,5`, `-0,25`). */
const formatNumber = (value: number): string =>
  toDecimalText(value, NUMBER_SCALE).replace(".", ",");

export default formatNumber;
