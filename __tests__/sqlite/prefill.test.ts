import { describe, expect, test } from "vitest";

import type { ResponseId, TemplateId } from "../../lib/index";
import { DYNAMIC_FORM_TEXTS } from "../../lib/index";
import { sampleTable, templateInput } from "../../lib/testing";
import {
  openForms,
  OTHER_VEHICLE,
  q,
  SIGNATURE,
  VEHICLE,
  WORK_ORDER,
} from "../support/db";
import { refusal } from "../support/refusal";

const R = DYNAMIC_FORM_TEXTS.responses;

const TONES = [
  { tone: "7.1", gram: q(300_000), mixed: null },
  { tone: "8.3", gram: q(300_000), mixed: true },
];

/** A colour card's template published, with one card about a client filled on it. */
const cards = () => {
  const opened = openForms();
  const { forms } = opened;
  const template = forms.templates.save({
    id: null,
    code: "RENK",
    name: "Renk kartı",
    kind: "color",
    fields: [
      { kind: "text", code: "brand", label: "Marka", required: true },
      { ...sampleTable(), required: true },
      { kind: "signature", code: "signature", label: "İmza" },
    ],
  });
  const revision = forms.templates.publish(template.id, 1);
  const first = forms.responses.save(
    revision.id,
    { brand: "Wella", tones: TONES, signature: SIGNATURE },
    { target: VEHICLE, filledAt: "2026-11-01T08:00:00.000Z" }
  );
  return { ...opened, template, revision, first };
};

describe("a table answer in a response", () => {
  test("is kept, reported once when it changes, compared by row and asked for whole", () => {
    const { forms, revision, first, log } = cards();
    expect(first.answers.tones).toEqual({
      fieldCode: "tones",
      kind: "table",
      value: TONES,
      normal: null,
      note: "",
    });
    const second = forms.responses.save(
      revision.id,
      { tones: [{ tone: "7.1", gram: q(400_000) }, { tone: "9.0" }] },
      { target: VEHICLE }
    );
    const compared = forms.responses
      .compare(second.id)
      .fields.find(({ code }) => code === "tones");
    expect(compared).toMatchObject({ changed: true, delta: null });
    expect(compared?.rows?.map(({ change }) => change)).toEqual([
      "changed",
      "added",
      "removed",
    ]);

    // The same rows again write nothing and tell nobody.
    const told = log.of("dynamicform.response.answered").length;
    const again = forms.responses.save(
      revision.id,
      { tones: [{ tone: "7.1", gram: q(400_000) }, { tone: "9.0" }] },
      { id: second.id, version: second.version }
    );
    expect(again.version).toBe(second.version);
    expect(log.of("dynamicform.response.answered")).toHaveLength(told);

    expect(
      refusal(() => forms.responses.complete(second.id, second.version)).fields
    ).toEqual([
      {
        field: "answers.brand",
        message: "“Marka” doldurulmadan form tamamlanamaz.",
      },
      {
        field: "answers.tones.1.gram",
        message: "2. satır: “Gram” doldurulmadan form tamamlanamaz.",
      },
    ]);
  });

  test("is refused cell by cell", () => {
    const { forms, revision } = cards();
    const error = refusal(() =>
      forms.responses.save(revision.id, {
        brand: "Wella",
        tones: [
          { tone: "7.1", gram: 5 },
          { tone: "8", x: 1 },
        ],
      })
    );
    expect(error.code).toBe("INVALID");
    expect(error.fields?.map(({ field }) => field)).toEqual([
      "answers.tones.0.gram",
      "answers.tones.1.x",
    ]);
    expect(
      refusal(() => forms.responses.save(revision.id, { tones: "x" })).fields
    ).toEqual([
      {
        field: "answers.tones",
        message: "“Tonlar” satırlardan oluşan bir liste olmalı.",
      },
    ]);
  });

  test("published before and filled stays as it was when the columns change", () => {
    const { forms, template, revision, first } = cards();
    const draft = forms.templates.get(template.id)!;
    const saved = forms.templates.save({
      ...draft,
      fields: [
        draft.fields[0]!,
        {
          ...sampleTable(),
          columns: [
            { kind: "text", code: "tone", label: "Ton no" },
            { kind: "scale", code: "gram", label: "Gram", min: 0, max: 100 },
          ],
        } as never,
      ],
    });
    const next = forms.templates.publish(saved.id, saved.version);
    expect(forms.templates.revision(revision.id)).toEqual(revision);
    expect(forms.responses.get(first.id)).toEqual(first);
    const later = forms.responses.save(
      next.id,
      { tones: [{ tone: "7.1", gram: 30 }] },
      { target: VEHICLE }
    );
    const compared = forms.responses
      .compare(later.id)
      .fields.find(({ code }) => code === "tones");
    expect(compared?.rows?.[0]?.cells[1]).toMatchObject({
      code: "gram",
      comparable: false,
      delta: null,
    });
    expect(
      forms.responses.prefill({ templateId: template.id, from: first.id })
    ).toMatchObject({
      revision: { id: next.id },
      answers: {
        brand: "Wella",
        tones: [
          { tone: "7.1", gram: null },
          { tone: "8.3", gram: null },
        ],
      },
      skipped: ["tones"],
    });
  });
});

describe("responses.prefill", () => {
  test("reads the target's latest response and writes nothing", () => {
    const { db, forms, template, revision, first } = cards();
    const rows = () =>
      db.prepare("SELECT COUNT(*) AS n FROM dynamicform_response").get();
    const before = rows();
    expect(
      forms.responses.prefill({ templateId: template.id, target: VEHICLE })
    ).toEqual({
      revision,
      from: first.id,
      answers: { brand: "Wella", tones: TONES },
      skipped: ["signature"],
    });
    const none = { revision, from: null, answers: {}, skipped: [] };
    expect(forms.responses.prefill({ templateId: template.id })).toEqual(none);
    expect(
      forms.responses.prefill({
        templateId: template.id,
        target: OTHER_VEHICLE,
      })
    ).toEqual(none);
    expect(
      forms.responses.prefill({
        templateId: template.id,
        target: VEHICLE,
        filledAt: "2026-10-31T08:00:00.000Z",
      })
    ).toEqual(none);
    expect(rows()).toEqual(before);
  });

  test("takes a named response of the same template about the same record only", () => {
    const { forms, template, first } = cards();
    const from = (input: object) =>
      forms.responses.prefill({ templateId: template.id, ...input });
    expect(from({ from: first.id, target: VEHICLE }).from).toBe(first.id);
    expect(from({ from: first.id }).from).toBe(first.id);
    expect(
      refusal(() => from({ from: first.id, target: OTHER_VEHICLE }))
    ).toMatchObject({
      code: "INVALID",
      fields: [{ field: "from", message: R.prefillTarget }],
    });
    expect(
      refusal(() => from({ from: first.id, target: WORK_ORDER })).message
    ).toBe(R.prefillTarget);
    const other = forms.templates.save(templateInput("BASKA"));
    forms.templates.publish(other.id, 1);
    expect(
      refusal(() =>
        forms.responses.prefill({ templateId: other.id, from: first.id })
      ).message
    ).toBe(R.prefillTemplate);
    // A response about no record may start one about any.
    const loose = forms.responses.save(first.revisionId, { brand: "Loreal" });
    expect(from({ from: loose.id, target: VEHICLE }).answers).toEqual({
      brand: "Loreal",
    });
    forms.responses.remove(first.id, first.version);
    expect(refusal(() => from({ from: first.id })).code).toBe("NOT_FOUND");
  });

  test("refuses what start refuses", () => {
    const { forms, template } = cards();
    const templateId = template.id;
    expect(() => forms.responses.prefill(null as never)).toThrow(TypeError);
    for (const input of [
      { templateId: "x" as TemplateId },
      { templateId: 5 as unknown as TemplateId },
    ])
      expect(refusal(() => forms.responses.prefill(input)).code).toBe(
        "NOT_FOUND"
      );
    expect(
      refusal(() => forms.responses.prefill({ templateId, day: "x" })).message
    ).toBe(R.dayInvalid);
    expect(
      refusal(() => forms.responses.prefill({ templateId, day: "2020-01-01" }))
        .code
    ).toBe("CONFLICT");
    expect(
      refusal(() =>
        forms.responses.prefill({ templateId, target: "x" as never })
      ).message
    ).toBe(R.targetInvalid);
    expect(
      refusal(() => forms.responses.prefill({ templateId, filledAt: "dün" }))
        .message
    ).toBe(R.filledAtInvalid);
  });
});

describe("responses.start with prefillFrom", () => {
  test("opens a response of its own with the earlier answers", () => {
    const { forms, template, first } = cards();
    const started = forms.responses.start({
      templateId: template.id,
      target: VEHICLE,
      owner: WORK_ORDER,
      prefillFrom: "previous",
    });
    expect(started.id).not.toBe(first.id);
    expect(started.owner).toEqual(WORK_ORDER);
    expect(started.answers.tones?.value).toEqual(TONES);
    expect(started.answers.signature).toBeUndefined();
    forms.responses.save(
      started.revisionId,
      { brand: "Loreal" },
      { id: started.id, version: started.version }
    );
    expect(forms.responses.get(first.id)).toEqual(first);
  });

  test("takes a named one, only what was filled by its own moment, or none", () => {
    const { forms, template, first } = cards();
    const start = (input: object) =>
      forms.responses.start({ templateId: template.id, ...input }).answers;
    expect(
      start({ prefillFrom: first.id, day: "2026-11-13" }).brand?.value
    ).toBe("Wella");
    expect(
      start({
        prefillFrom: "previous",
        target: VEHICLE,
        filledAt: "2026-10-01T08:00:00.000Z",
      })
    ).toEqual({});
    expect(start({ target: VEHICLE })).toEqual({});
    expect(refusal(() => start({ prefillFrom: "x" as ResponseId })).code).toBe(
      "NOT_FOUND"
    );
  });
});
