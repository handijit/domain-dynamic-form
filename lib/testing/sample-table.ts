import type { FieldInput } from "@handijitcom/domain-dynamic-form";
import type { Qty4 } from "@handijitcom/decimal";

/**
 * A table field as a program's tests fill it, a colour formula's tones: the tone's number and its
 * grams, both required in a row, and whether it was mixed in the bowl.
 */
const sampleTable = (): FieldInput => ({
  kind: "table",
  code: "tones",
  label: "Tonlar",
  columns: [
    { kind: "text", code: "tone", label: "Ton no", required: true },
    {
      kind: "number",
      code: "gram",
      label: "Gram",
      unit: "g",
      decimals: 1,
      min: 0 as Qty4,
      required: true,
    },
    { kind: "yes_no", code: "mixed", label: "Karıştırıldı" },
  ],
  maxRows: 6,
});

export default sampleTable;
