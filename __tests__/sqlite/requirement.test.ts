import { describe, expect, test } from "vitest";

import { templateInput } from "../../lib/testing";
import {
  openForms,
  OTHER_ORDER,
  q,
  SIGNATURE,
  WORK_ORDER,
} from "../support/db";

const subject = (ref = WORK_ORDER) => ({
  subjectType: ref.type,
  subjectId: ref.id,
});

describe("responses.requirement", () => {
  test("holds when every response of the owner has its required fields", () => {
    const { forms } = openForms();
    const template = forms.templates.save(
      templateInput("KABUL", { name: "Araç kabul" })
    );
    const revision = forms.templates.publish(template.id, 1);
    // No response at all, and no template asked for: nothing is missing.
    expect(forms.responses.requirement(subject())).toBe(true);
    const response = forms.responses.save(
      revision.id,
      { brake_noise: false },
      { owner: WORK_ORDER }
    );
    expect(forms.responses.requirement(subject())).toBe(
      "“Araç kabul” formunda boş zorunlu alan var: Kilometre, Müşteri imzası."
    );
    const filled = forms.responses.save(
      revision.id,
      { odometer: q(10_000), signature: SIGNATURE },
      { id: response.id, version: response.version }
    );
    expect(forms.responses.requirement(subject())).toBe(true);
    expect(
      forms.responses.requirement({ ...subject(), params: { completed: true } })
    ).toBe("“Araç kabul” formu tamamlanmamış.");
    forms.responses.complete(response.id, filled.version);
    expect(
      forms.responses.requirement({ ...subject(), params: { completed: true } })
    ).toBe(true);
  });

  test("asks for a template's response by code, in any case", () => {
    const { forms } = openForms();
    const template = forms.templates.save(
      templateInput("KABUL", { name: "Araç kabul" })
    );
    const revision = forms.templates.publish(template.id, 1);
    expect(
      forms.responses.requirement({
        ...subject(),
        params: { template: "kabul" },
      })
    ).toBe("“Araç kabul” formu doldurulmamış.");
    expect(
      forms.responses.requirement({ ...subject(), params: { template: "YOK" } })
    ).toBe("“YOK” formu doldurulmamış.");
    forms.responses.save(
      revision.id,
      { brake_noise: false, odometer: q(10_000), signature: SIGNATURE },
      { owner: WORK_ORDER }
    );
    expect(
      forms.responses.requirement({
        ...subject(),
        params: { template: "KABUL" },
      })
    ).toBe(true);
    // Another owner's responses do not count.
    expect(
      forms.responses.requirement({
        ...subject(OTHER_ORDER),
        params: { template: "KABUL" },
      })
    ).toBe("“Araç kabul” formu doldurulmamış.");
    // A template code that is not text is no template asked for.
    expect(
      forms.responses.requirement({ ...subject(), params: { template: 5 } })
    ).toBe(true);
  });
});
