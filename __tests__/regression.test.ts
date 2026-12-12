import { describe, expect, test } from "vitest";

import {
  checkFields,
  compareAnswers,
  fillText,
  validateAnswers,
} from "../lib/index";
import type { Answer } from "../lib/index";
import { openForms, q, SIGNATURE } from "./support/db";

// One test per fixed bug, named after the wrong behaviour; each goes red with its fix reverted.

const { fields: CONSTRUCTOR_FIELDS } = checkFields([
  {
    kind: "yes_no",
    code: "constructor",
    label: "Kurucu",
    required: true,
    normal: true,
  },
  { kind: "number", code: "km", label: "Kilometre" },
]);

describe("1.0.0", () => {
  test("fillText filled a mark named after an Object member with that member's source", () => {
    expect(
      fillText("{constructor} {toString} {label}", { label: "Fren" })
    ).toBe("{constructor} {toString} Fren");
  });

  test("validateAnswers took a required field coded constructor as answered when it was empty", () => {
    expect(validateAnswers(CONSTRUCTOR_FIELDS, {}).missing).toEqual([
      { code: "constructor", label: "Kurucu" },
    ]);
  });

  test("compareAnswers read Object as the answer of a field coded constructor", () => {
    const current: Record<string, Answer> = {};
    expect(compareAnswers(CONSTRUCTOR_FIELDS, current, {})[0]).toMatchObject({
      current: null,
      previous: null,
      comparable: true,
      changed: false,
    });
  });

  test("a response completed with its required field coded constructor empty, and quick entry skipped it", () => {
    const { forms } = openForms();
    const template = forms.templates.save({
      id: null,
      code: "K",
      name: "Kurucu",
      fields: [
        {
          kind: "yes_no",
          code: "constructor",
          label: "Kurucu",
          required: true,
          normal: true,
        },
        { kind: "signature", code: "sign", label: "İmza" },
      ],
    });
    const revision = forms.templates.publish(template.id, 1);
    const open = forms.responses.save(revision.id, { sign: SIGNATURE });
    expect(() => forms.responses.complete(open.id, open.version)).toThrow(
      "“Kurucu” doldurulmadan form tamamlanamaz."
    );
    const quick = forms.responses.save(revision.id, {}, { fillNormal: true });
    expect(quick.answers.constructor).toMatchObject({
      value: true,
      normal: true,
    });
  });

  test("a save that changed only a response's answers kept its version, so a stale copy wrote over them", () => {
    const { forms } = openForms();
    const template = forms.templates.save({
      id: null,
      code: "K",
      name: "Kabul",
      fields: [{ kind: "number", code: "km", label: "Kilometre" }],
    });
    const revision = forms.templates.publish(template.id, 1);
    const response = forms.responses.save(revision.id, {});
    const first = forms.responses.save(
      revision.id,
      { km: q(10_000) },
      { id: response.id, version: response.version }
    );
    expect(first.version).toBe(response.version + 1);
    expect(() =>
      forms.responses.save(
        revision.id,
        { km: q(20_000) },
        { id: response.id, version: response.version }
      )
    ).toThrow(expect.objectContaining({ code: "VERSION_CONFLICT" }));
    expect(forms.responses.get(response.id)?.answers.km?.value).toBe(10_000);
  });

  test("publishing kept the template's version, so a stale copy of the draft went through", () => {
    const { forms } = openForms();
    const template = forms.templates.save({
      id: null,
      code: "K",
      name: "Kabul",
      fields: [{ kind: "number", code: "km", label: "Kilometre" }],
    });
    forms.templates.publish(template.id, template.version);
    expect(() =>
      forms.templates.save({
        ...template,
        version: template.version,
        name: "Eski kopya",
      })
    ).toThrow(expect.objectContaining({ code: "VERSION_CONFLICT" }));
    expect(() =>
      forms.templates.setStatus(template.id, template.version, "passive")
    ).toThrow(expect.objectContaining({ code: "VERSION_CONFLICT" }));
  });
});
