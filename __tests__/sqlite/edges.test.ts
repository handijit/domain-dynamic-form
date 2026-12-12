import { describe, expect, test } from "vitest";

import { isDynamicFormError } from "../../lib/index";
import type { ResponseId, RevisionId, TemplateId } from "../../lib/index";
import { templateInput } from "../../lib/testing";
import { openForms, q } from "../support/db";

// The rare inputs of the service: ids that are not text, references that are not objects.

const refusal = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (isDynamicFormError(error)) return error;
    throw error;
  }
  throw new Error("expected a refusal");
};

const NOT_TEXT = 5 as never;

describe("ids that are not text", () => {
  test("find nothing and refuse as not found", () => {
    const { forms } = openForms();
    const template = forms.templates.save(templateInput("A"));
    forms.templates.publish(template.id, 1);
    expect(forms.templates.revisionInForce(NOT_TEXT as TemplateId)).toBeNull();
    expect(
      refusal(() => forms.responses.validate(NOT_TEXT as ResponseId)).code
    ).toBe("NOT_FOUND");
    expect(
      refusal(() => forms.responses.start({ templateId: NOT_TEXT })).code
    ).toBe("NOT_FOUND");
    expect(
      refusal(() => forms.responses.save(NOT_TEXT as RevisionId, {})).code
    ).toBe("NOT_FOUND");
  });
});

describe("the service's own checks", () => {
  test("refuse an owner or a target that is not an object", () => {
    const { forms } = openForms();
    const template = forms.templates.save(templateInput("A"));
    const revision = forms.templates.publish(template.id, 1);
    expect(
      refusal(() =>
        forms.responses.save(revision.id, {}, { owner: "x" as never })
      ).fields
    ).toEqual([
      { field: "owner", message: "Yanıtın bağlı olduğu kayıt geçersiz." },
    ]);
    expect(
      refusal(() =>
        forms.responses.save(revision.id, {}, { target: [] as never })
      ).fields
    ).toEqual([
      { field: "target", message: "Yanıtın ilgili olduğu kayıt geçersiz." },
    ]);
  });

  test("keeps a multiple choice as a list and a note only on an answered field", () => {
    const { forms } = openForms();
    const template = forms.templates.save({
      id: null,
      code: "C",
      name: "Çoklu",
      fields: [
        {
          kind: "choice",
          code: "parts",
          label: "Parçalar",
          multiple: true,
          options: [
            { code: "pad", label: "Balata", normal: true },
            { code: "disc", label: "Disk" },
          ],
        },
        { kind: "number", code: "km", label: "Kilometre" },
      ],
    });
    const revision = forms.templates.publish(template.id, 1);
    const saved = forms.responses.save(revision.id, {
      parts: ["disc", "pad"],
      km: q(10_000),
    });
    expect(saved.answers.parts).toMatchObject({
      value: ["pad", "disc"],
      normal: false,
    });
    expect(forms.responses.get(saved.id)?.answers.parts?.value).toEqual([
      "pad",
      "disc",
    ]);
    expect(
      refusal(() =>
        forms.responses.save(revision.id, {}, { notes: { km: "not" } })
      ).fields
    ).toEqual([
      {
        field: "notes.km",
        message:
          "Not, yanıtı olan bir alana yazılır. Önce “Kilometre” alanını doldurun.",
      },
    ]);
  });
});
