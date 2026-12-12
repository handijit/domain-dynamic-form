import type { TemplateInput } from "@handijitcom/domain-dynamic-form";

import sampleFields from "./sample-fields";

/** A new template's input over `sampleFields`, with any part replaced. */
const templateInput = (
  code: string,
  overrides: Partial<TemplateInput> = {}
): TemplateInput => ({
  id: null,
  code,
  name: `${code} formu`,
  kind: "intake",
  fields: sampleFields(),
  ...overrides,
});

export default templateInput;
