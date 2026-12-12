import { describe, expect, test } from "vitest";

import { createDynamicFormService } from "../../lib/sqlite";
import { templateInput } from "../../lib/testing";
import { openForms, VEHICLE, WORK_ORDER } from "../support/db";

describe("the dynamicform.response.answered event", () => {
  test("names the values a save set or cleared, after the saved event", () => {
    const { forms, log } = openForms();
    const template = forms.templates.save(templateInput("GAZ"));
    const revision = forms.templates.publish(template.id, 1);
    const response = forms.responses.save(
      revision.id,
      { tyres: "worn", fuel: 2 },
      { owner: WORK_ORDER, target: VEHICLE }
    );
    expect(log.events.at(-2)?.type).toBe("dynamicform.response.saved");
    expect(log.of("dynamicform.response.answered")).toEqual([
      {
        type: "dynamicform.response.answered",
        responseId: response.id,
        templateId: template.id,
        templateCode: "GAZ",
        revisionId: revision.id,
        owner: WORK_ORDER,
        target: VEHICLE,
        answers: [
          {
            code: "tyres",
            section: "Ön kontrol",
            kind: "choice",
            value: "worn",
            previous: null,
            normal: false,
          },
          {
            code: "fuel",
            section: "",
            kind: "scale",
            value: 2,
            previous: null,
            normal: null,
          },
        ],
      },
    ]);
    // The same value again, or a note alone: no event. A change and a clearing: one.
    const noted = forms.responses.save(
      revision.id,
      { fuel: 2 },
      { id: response.id, version: response.version, notes: { fuel: "yarım" } }
    );
    expect(log.of("dynamicform.response.answered")).toHaveLength(1);
    forms.responses.save(
      revision.id,
      { fuel: 3, tyres: null },
      { id: response.id, version: noted.version }
    );
    expect(log.of("dynamicform.response.answered").at(-1)?.answers).toEqual([
      {
        code: "tyres",
        section: "Ön kontrol",
        kind: "choice",
        value: null,
        previous: "worn",
        normal: null,
      },
      {
        code: "fuel",
        section: "",
        kind: "scale",
        value: 3,
        previous: 2,
        normal: null,
      },
    ]);
  });

  test("a rule hook that throws undoes the save", () => {
    const opened = openForms();
    const template = opened.forms.templates.save(templateInput("GAZ"));
    const revision = opened.forms.templates.publish(template.id, 1);
    const guarded = createDynamicFormService(opened.data, {
      onEvent: (event) => {
        if (event.type === "dynamicform.response.answered")
          throw new Error("12 ay içinde ikinci gaz dolumu");
      },
    });
    expect(() => guarded.responses.save(revision.id, { fuel: 1 })).toThrow(
      "12 ay içinde ikinci gaz dolumu"
    );
    expect(opened.forms.responses.list()).toEqual([]);
  });

  test("a service without onEvent writes as well", () => {
    const opened = openForms();
    const quiet = createDynamicFormService(opened.data);
    const template = quiet.templates.save(templateInput("A"));
    expect(quiet.templates.publish(template.id, 1).revisionNo).toBe(1);
  });
});
