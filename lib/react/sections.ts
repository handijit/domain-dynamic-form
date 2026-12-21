import type { Field } from "@handijitcom/domain-dynamic-form";

/** The fields under their section names, in order; a name that comes back opens a new section. */
const sectionsOf = (
  fields: readonly Field[]
): { readonly name: string; readonly fields: Field[] }[] => {
  const sections: { readonly name: string; readonly fields: Field[] }[] = [];
  for (const field of fields) {
    const open = sections.at(-1);
    if (open?.name === field.section) open.fields.push(field);
    else sections.push({ name: field.section, fields: [field] });
  }
  return sections;
};

export { sectionsOf };
