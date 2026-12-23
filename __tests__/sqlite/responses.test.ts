import { describe, expect, test } from "vitest";

import type { ResponseId, RevisionId, TemplateId } from "../../lib/index";
import { DYNAMIC_FORM_TEXTS } from "../../lib/index";
import { answerId } from "../../lib/sqlite";
import { sampleFields, templateInput } from "../../lib/testing";
import {
  openForms,
  OTHER_ORDER,
  OTHER_VEHICLE,
  q,
  SIGNATURE,
  together,
  USER,
  VEHICLE,
  WORK_ORDER,
} from "../support/db";

const R = DYNAMIC_FORM_TEXTS.responses;

const refusal = (call: () => unknown) => {
  try {
    call();
  } catch (error) {
    return error as {
      code: string;
      message: string;
      fields?: { field: string; message: string }[];
    };
  }
  throw new Error("nothing was refused");
};

/** A service with the sample template published, targeting vehicles. */
const published = (options: Parameters<typeof openForms>[1] = {}) => {
  const opened = openForms({}, options);
  const template = opened.forms.templates.save(
    templateInput("KABUL", {
      name: "Araç kabul formu",
      targetType: "asset.object",
    })
  );
  const revision = opened.forms.templates.publish(template.id, 1);
  return { ...opened, template, revision };
};

const COMPLETE = {
  brake_noise: false,
  odometer: q(1_250_000_000),
  signature: SIGNATURE,
};

describe("responses.save", () => {
  test("saves a response bound to its revision, with its answers and normals", () => {
    const { forms, revision, log } = published();
    const saved = forms.responses.save(
      revision.id,
      {
        brake_noise: true,
        tyres: "worn",
        odometer: q(1_250_000_000),
        tyre_pressure: q(31_000),
        fuel: 2,
        complaint: "  Rölantide titreme ",
        photos: ["p1", "p2"],
        signature: SIGNATURE,
      },
      {
        owner: WORK_ORDER,
        target: VEHICLE,
        filledBy: USER,
        notes: { tyres: " Sol ön ", brake_noise: null },
      }
    );
    expect(saved).toMatchObject({
      version: 1,
      revisionId: revision.id,
      revisionNo: 1,
      templateCode: "KABUL",
      templateName: "Araç kabul formu",
      owner: WORK_ORDER,
      target: VEHICLE,
      filledBy: USER,
      completedAt: null,
    });
    expect(saved.filledAt).toMatch(/^2026-11-13T07:00:00\.\d{3}Z$/);
    expect(saved.revision.id).toBe(revision.id);
    expect(saved.answers.tyres).toEqual({
      fieldCode: "tyres",
      kind: "choice",
      value: "worn",
      normal: false,
      note: "Sol ön",
    });
    expect(saved.answers.brake_noise).toMatchObject({
      value: true,
      normal: false,
    });
    expect(saved.answers.odometer).toMatchObject({
      value: 1_250_000_000,
      normal: null,
    });
    expect(saved.answers.tyre_pressure).toMatchObject({
      value: 31_000,
      normal: false,
    });
    expect(saved.answers.fuel).toMatchObject({ value: 2, normal: null });
    expect(saved.answers.complaint?.value).toBe("Rölantide titreme");
    expect(saved.answers.photos?.value).toEqual(["p1", "p2"]);
    expect(saved.answers.signature?.value).toEqual(SIGNATURE);
    expect(saved.outOfNormal).toEqual([
      "brake_noise",
      "tyres",
      "tyre_pressure",
    ]);
    expect(log.of("dynamicform.response.saved")).toEqual([
      {
        type: "dynamicform.response.saved",
        responseId: saved.id,
        templateId: revision.templateId,
        revisionId: revision.id,
        owner: WORK_ORDER,
        target: VEHICLE,
      },
    ]);
    expect(forms.responses.get(saved.id)).toEqual(saved);
  });

  test("changes only the answers it names, clears with null, keeps the rest", () => {
    const { forms, revision, db } = published();
    const saved = forms.responses.save(
      revision.id,
      { fuel: 2, complaint: "x", tyres: "ok" },
      { notes: { tyres: "iyi" } }
    );
    const changed = forms.responses.save(
      revision.id,
      { fuel: 3, complaint: null, tyres: [] },
      { id: saved.id, version: saved.version }
    );
    // Its answers are its parts: a save that changed only them moves its version.
    expect(changed.version).toBe(2);
    expect(changed.answers.fuel?.value).toBe(3);
    expect(changed.answers.complaint).toBeUndefined();
    expect(changed.answers.tyres).toBeUndefined();
    // Answered again, a cleared answer comes back as the same row, its note gone with it.
    const again = forms.responses.save(
      revision.id,
      { tyres: "flat" },
      { id: saved.id, version: changed.version }
    );
    expect(again.answers.tyres).toMatchObject({ value: "flat", note: "" });
    const rows = db
      .prepare(
        "SELECT id, version, deleted_at FROM dynamicform_answer WHERE field_code = 'tyres'"
      )
      .all();
    expect(rows).toEqual(
      together.isOn
        ? []
        : [{ id: answerId(saved.id, "tyres"), version: 4, deleted_at: null }]
    );
    // A note alone on an answered field.
    const noted = forms.responses.save(
      revision.id,
      {},
      { id: saved.id, version: again.version, notes: { fuel: "yarım" } }
    );
    expect(noted.answers.fuel).toMatchObject({ value: 3, note: "yarım" });
    expect(noted.version).toBe(again.version + 1);
    // Clearing an answer that is not there writes nothing, and the version stays.
    const untouched = forms.responses.save(
      revision.id,
      { complaint: null },
      { id: saved.id, version: noted.version }
    );
    expect(untouched.answers.complaint).toBeUndefined();
    expect(untouched.version).toBe(noted.version);
  });

  test("changes the response's own parts under its version", () => {
    const { forms, revision } = published();
    const saved = forms.responses.save(revision.id, {}, { owner: WORK_ORDER });
    const moved = forms.responses.save(
      revision.id,
      {},
      {
        id: saved.id,
        version: 1,
        owner: OTHER_ORDER,
        target: VEHICLE,
        filledAt: "2026-11-12T08:00:00.000Z",
        filledBy: USER,
      }
    );
    expect(moved).toMatchObject({
      version: 2,
      owner: OTHER_ORDER,
      target: VEHICLE,
      filledAt: "2026-11-12T08:00:00.000Z",
      filledBy: USER,
    });
    const kept = forms.responses.save(
      revision.id,
      { fuel: 1 },
      { id: saved.id, version: 2 }
    );
    expect(kept).toMatchObject({
      owner: OTHER_ORDER,
      target: VEHICLE,
      filledBy: USER,
      version: 3,
    });
    const cleared = forms.responses.save(
      revision.id,
      {},
      { id: saved.id, version: 3, owner: null, target: null, filledBy: null }
    );
    expect(cleared).toMatchObject({
      owner: null,
      target: null,
      filledBy: null,
      version: 4,
    });
    expect(
      refusal(() =>
        forms.responses.save(
          revision.id,
          {},
          { id: saved.id, version: 3, owner: WORK_ORDER }
        )
      ).code
    ).toBe("VERSION_CONFLICT");
    expect(
      refusal(() => forms.responses.save(revision.id, {}, { id: saved.id }))
        .message
    ).toBe(DYNAMIC_FORM_TEXTS.common.versionRequired);
  });

  test("quick entry fills the normal answers of the fields still empty", () => {
    const { forms, revision } = published();
    const quick = forms.responses.save(
      revision.id,
      { tyres: "flat", odometer: q(10_000) },
      { fillNormal: true }
    );
    expect(quick.answers.brake_noise).toMatchObject({
      value: false,
      normal: true,
    });
    expect(quick.answers.tyres).toMatchObject({ value: "flat", normal: false });
    expect(quick.outOfNormal).toEqual(["tyres"]);
    // An answer already there, or one cleared on purpose, is not refilled.
    const cleared = forms.responses.save(
      revision.id,
      { brake_noise: true, tyres: null },
      { id: quick.id, version: 1, fillNormal: true }
    );
    expect(cleared.answers.brake_noise?.value).toBe(true);
    expect(cleared.answers.tyres).toBeUndefined();
  });

  test("collects every issue of the answers, the notes and the response's parts", () => {
    const { forms, revision } = published();
    const error = refusal(() =>
      forms.responses.save(
        revision.id,
        {
          brake_noise: "evet" as never,
          unknown: 1,
          odometer: q(15_000),
          tyres: null,
        },
        {
          owner: { type: "is emri", id: "1" },
          target: { type: "asset.object", id: "x" },
          filledAt: "dün",
          filledBy: "u1",
          notes: {
            nope: "x",
            fuel: "x".repeat(1001),
            complaint: 5 as unknown as string,
            tyres: "not",
          },
        }
      )
    );
    expect(error.code).toBe("INVALID");
    expect(error.fields?.map((issue) => issue.field)).toEqual([
      "owner",
      "target",
      "filledAt",
      "filledBy",
      "answers.brake_noise",
      "answers.unknown",
      "answers.odometer",
      "notes.nope",
      "notes.fuel",
      "notes.complaint",
      "notes.tyres",
    ]);
    expect(error.fields?.at(-1)?.message).toBe(
      "Not, yanıtı olan bir alana yazılır. Önce “Lastikler” alanını doldurun."
    );
    expect(
      refusal(() => forms.responses.save(revision.id, null as never)).fields
    ).toEqual([
      { field: "answers", message: DYNAMIC_FORM_TEXTS.common.invalid },
    ]);
    expect(
      refusal(() =>
        forms.responses.save(revision.id, {}, { notes: [] as never })
      ).fields
    ).toEqual([{ field: "notes", message: DYNAMIC_FORM_TEXTS.common.invalid }]);
    expect(() => forms.responses.save(revision.id, {}, null as never)).toThrow(
      TypeError
    );
  });

  test("holds a target to the template's target type", () => {
    const { forms, revision } = published();
    expect(
      refusal(() =>
        forms.responses.save(
          revision.id,
          {},
          { target: { type: "party.account", id: VEHICLE.id } }
        )
      ).fields
    ).toEqual([
      {
        field: "target",
        message: "Bu form yalnız “asset.object” kayıtları için doldurulur.",
      },
    ]);
  });

  test("refuses a missing revision, a passive or removed template for a new response", () => {
    const { forms, revision, template } = published();
    expect(
      refusal(() =>
        forms.responses.save(
          "0193a3c4-7e21-7a3b-9c4d-00000000dead" as RevisionId,
          {}
        )
      )
    ).toMatchObject({
      code: "NOT_FOUND",
      message: DYNAMIC_FORM_TEXTS.templates.revisionNotFound,
    });
    expect(refusal(() => forms.responses.save(5 as never, {})).code).toBe(
      "NOT_FOUND"
    );
    const open = forms.responses.save(revision.id, { fuel: 1 });
    forms.templates.setStatus(template.id, 2, "passive");
    expect(refusal(() => forms.responses.save(revision.id, {}))).toMatchObject({
      code: "CONFLICT",
      message: DYNAMIC_FORM_TEXTS.templates.passive,
    });
    // An open response of a passive template still takes answers.
    expect(
      forms.responses.save(
        revision.id,
        { fuel: 2 },
        { id: open.id, version: 1 }
      ).answers.fuel?.value
    ).toBe(2);
    forms.templates.remove(template.id, 3);
    expect(refusal(() => forms.responses.save(revision.id, {}))).toMatchObject({
      code: "NOT_FOUND",
      message: DYNAMIC_FORM_TEXTS.templates.notFound,
    });
  });

  test("never moves a response to another revision, nor changes a completed one", () => {
    const { forms, revision, template } = published();
    const saved = forms.responses.save(revision.id, COMPLETE);
    forms.templates.save({
      ...templateInput("KABUL"),
      id: template.id,
      version: 2,
      fields: sampleFields().slice(0, 3),
    });
    const second = forms.templates.publish(template.id, 3);
    expect(
      refusal(() =>
        forms.responses.save(second.id, {}, { id: saved.id, version: 1 })
      )
    ).toMatchObject({ code: "CONFLICT", message: R.revisionChange });
    // A response started on the first revision carries on with it.
    const carried = forms.responses.save(
      revision.id,
      { complaint: "x" },
      { id: saved.id, version: 1 }
    );
    expect(carried.revisionNo).toBe(1);
    forms.responses.complete(saved.id, carried.version);
    expect(
      refusal(() =>
        forms.responses.save(
          revision.id,
          {},
          { id: saved.id, version: carried.version + 1 }
        )
      )
    ).toMatchObject({ code: "CONFLICT", message: R.completed });
    expect(
      refusal(() =>
        forms.responses.save(
          revision.id,
          {},
          {
            id: "0193a3c4-7e21-7a3b-9c4d-00000000dead" as ResponseId,
            version: 1,
          }
        )
      ).code
    ).toBe("NOT_FOUND");
  });
});

describe("responses.complete, reopen, remove and restore", () => {
  test("completes only with the required fields answered", () => {
    const { forms, revision, log } = published();
    const saved = forms.responses.save(revision.id, { odometer: q(10_000) });
    const error = refusal(() => forms.responses.complete(saved.id, 1));
    expect(error).toMatchObject({
      code: "INVALID",
      message: "“Fren sesi var mı?” doldurulmadan form tamamlanamaz.",
    });
    expect(error.fields?.map((issue) => issue.field)).toEqual([
      "answers.brake_noise",
      "answers.signature",
    ]);
    expect(forms.responses.validate(saved.id)).toMatchObject({ ok: false });
    forms.responses.save(revision.id, COMPLETE, { id: saved.id, version: 1 });
    expect(forms.responses.validate(saved.id)).toEqual({
      ok: true,
      missing: [],
      issues: [],
    });
    expect(refusal(() => forms.responses.complete(saved.id, 1)).code).toBe(
      "VERSION_CONFLICT"
    );
    const done = forms.responses.complete(saved.id, 2);
    expect(done.completedAt).toMatch(/^2026-11-13T/);
    expect(done.version).toBe(3);
    expect(log.of("dynamicform.response.completed")).toHaveLength(1);
    expect(refusal(() => forms.responses.complete(saved.id, 3))).toMatchObject({
      code: "CONFLICT",
      message: R.alreadyCompleted,
    });
    expect(refusal(() => forms.responses.remove(saved.id, 3))).toMatchObject({
      code: "CONFLICT",
      message: R.removeCompleted,
    });
    const reopened = forms.responses.reopen(saved.id, 3, "Kilometre yanlış");
    expect(reopened).toMatchObject({ completedAt: null, version: 4 });
    expect(log.of("dynamicform.response.reopened")).toHaveLength(1);
    expect(refusal(() => forms.responses.reopen(saved.id, 4))).toMatchObject({
      code: "CONFLICT",
      message: R.notCompleted,
    });
    expect(refusal(() => forms.responses.complete(saved.id, 3)).code).toBe(
      "VERSION_CONFLICT"
    );
    forms.responses.complete(saved.id, 4);
    expect(forms.responses.reopen(saved.id, 5).completedAt).toBeNull();
  });

  test("removes an open response and brings it back", () => {
    const { forms, revision, log } = published();
    const saved = forms.responses.save(
      revision.id,
      { fuel: 1 },
      { owner: WORK_ORDER }
    );
    forms.responses.remove(saved.id, 1);
    expect(forms.responses.get(saved.id)).toBeNull();
    expect(forms.responses.list({ owner: WORK_ORDER })).toEqual([]);
    expect(log.of("dynamicform.response.removed")).toHaveLength(1);
    expect(refusal(() => forms.responses.validate(saved.id)).code).toBe(
      "NOT_FOUND"
    );
    const back = forms.responses.restore(saved.id, 2);
    expect(back).toMatchObject({ version: 3 });
    expect(back.answers.fuel?.value).toBe(1);
    expect(refusal(() => forms.responses.restore(saved.id, 3)).code).toBe(
      "NOT_FOUND"
    );
    expect(refusal(() => forms.responses.restore(5 as never, 1)).code).toBe(
      "NOT_FOUND"
    );
    expect(forms.responses.get(5 as never)).toBeNull();
  });
});

describe("responses.list", () => {
  test("filters by owner, target, template and completion, the latest filled first", () => {
    const { forms, revision } = published();
    const a = forms.responses.save(revision.id, COMPLETE, {
      owner: WORK_ORDER,
      target: VEHICLE,
      filledAt: "2026-11-10T08:00:00.000Z",
    });
    const b = forms.responses.save(
      revision.id,
      {},
      {
        owner: OTHER_ORDER,
        target: VEHICLE,
        filledAt: "2026-11-11T08:00:00.000Z",
      }
    );
    const c = forms.responses.save(
      revision.id,
      {},
      {
        target: OTHER_VEHICLE,
        filledAt: "2026-11-12T08:00:00.000Z",
      }
    );
    forms.responses.complete(a.id, 1);
    expect(forms.responses.list().map((row) => row.id)).toEqual([
      c.id,
      b.id,
      a.id,
    ]);
    expect(
      forms.responses.list({ owner: WORK_ORDER }).map((row) => row.id)
    ).toEqual([a.id]);
    expect(
      forms.responses.list({ target: VEHICLE }).map((row) => row.id)
    ).toEqual([b.id, a.id]);
    expect(
      forms.responses.list({ templateId: revision.templateId, limit: 1 })
    ).toHaveLength(1);
    // The rest is read a page at a time.
    const all = forms.responses.list().map((row) => row.id);
    expect(
      forms.responses.list({ limit: 1, offset: 1 }).map((row) => row.id)
    ).toEqual([all[1]]);
    expect(forms.responses.list({ offset: all.length })).toEqual([]);
    for (const offset of [-1, 0.5])
      expect(refusal(() => forms.responses.list({ offset }))).toMatchObject({
        code: "INVALID",
        message: "Listenin başlangıcı 0 ya da büyük bir tam sayı olmalı.",
      });
    expect(
      forms.responses.list({ completed: true }).map((row) => row.id)
    ).toEqual([a.id]);
    expect(forms.responses.list({ completed: false })).toHaveLength(2);
    expect(forms.responses.list({ templateId: "x" as TemplateId })).toEqual([]);
    expect(refusal(() => forms.responses.list({ limit: 0 }))).toMatchObject({
      code: "INVALID",
      message: "Liste sınırı 1 ile 1000 arasında bir tam sayı olmalı.",
    });
    expect(refusal(() => forms.responses.list({ limit: 1001 })).code).toBe(
      "INVALID"
    );
  });
});

describe("responses.previous, compare and history", () => {
  test("compare puts each answer beside the previous response about the same target", () => {
    const { forms, revision, template } = published();
    const first = forms.responses.save(
      revision.id,
      { odometer: q(1_200_000_000), fuel: 3, tyre_pressure: q(22_000) },
      { target: VEHICLE, filledAt: "2026-10-01T08:00:00.000Z" }
    );
    // Another vehicle's and a removed response never count.
    forms.responses.save(
      revision.id,
      { odometer: q(10_000) },
      {
        target: OTHER_VEHICLE,
        filledAt: "2026-10-15T08:00:00.000Z",
      }
    );
    const removed = forms.responses.save(
      revision.id,
      { odometer: q(1_230_000_000) },
      {
        target: VEHICLE,
        filledAt: "2026-10-20T08:00:00.000Z",
      }
    );
    forms.responses.remove(removed.id, 1);
    // A later revision of the same template is compared by field code.
    forms.templates.save({
      ...templateInput("KABUL"),
      id: template.id,
      version: 2,
      targetType: "asset.object",
    });
    const second = forms.templates.publish(template.id, 3);
    const now = forms.responses.save(
      second.id,
      { odometer: q(1_250_000_000), fuel: 1 },
      { target: VEHICLE, filledAt: "2026-11-13T08:00:00.000Z" }
    );
    expect(forms.responses.previous(now.id)?.id).toBe(first.id);
    expect(forms.responses.previous(first.id)).toBeNull();
    const comparison = forms.responses.compare(now.id);
    expect(comparison.previousId).toBe(first.id);
    const of = (code: string) =>
      comparison.fields.find((row) => row.code === code)!;
    expect(of("odometer")).toMatchObject({ changed: true, delta: 50_000_000 });
    expect(of("fuel").delta).toBe(-2);
    expect(of("tyre_pressure")).toMatchObject({ current: null, changed: true });
    expect(forms.responses.compare(first.id)).toMatchObject({
      previousId: null,
    });

    const history = forms.responses.history({
      templateId: template.id,
      target: VEHICLE,
      fieldCode: "odometer",
    });
    expect(
      history.map((point) => [point.revisionNo, point.answer.value])
    ).toEqual([
      [2, 1_250_000_000],
      [1, 1_200_000_000],
    ]);
    expect(
      forms.responses.history({
        templateId: template.id,
        target: VEHICLE,
        fieldCode: "tyre_pressure",
      })
    ).toHaveLength(1);
    expect(
      forms.responses.history({
        templateId: template.id,
        target: VEHICLE,
        fieldCode: "odometer",
        limit: 1,
      })
    ).toHaveLength(1);
    expect(
      refusal(() =>
        forms.responses.history({
          templateId: template.id,
          target: VEHICLE,
          fieldCode: "odometer",
          limit: 0,
        })
      ).code
    ).toBe("INVALID");
    expect(
      refusal(() =>
        forms.responses.history({
          templateId: template.id,
          target: { type: "x", id: "y" },
          fieldCode: "a",
        })
      ).code
    ).toBe("INVALID");
  });

  test("a response without a target has no previous one; ties on the instant go by id", () => {
    const { forms, revision } = published();
    const lone = forms.responses.save(revision.id, { fuel: 1 });
    expect(forms.responses.previous(lone.id)).toBeNull();
    const at = "2026-11-13T08:00:00.000Z";
    const a = forms.responses.save(
      revision.id,
      { fuel: 1 },
      { target: VEHICLE, filledAt: at }
    );
    const b = forms.responses.save(
      revision.id,
      { fuel: 2 },
      { target: VEHICLE, filledAt: at }
    );
    expect(forms.responses.previous(b.id)?.id).toBe(a.id);
    expect(forms.responses.previous(a.id)).toBeNull();
  });

  // Its rows are written by hand.
  test.skipIf(together.isOn)(
    "reads past an answer row this version cannot read",
    () => {
      const { forms, revision, template, db } = published();
      const saved = forms.responses.save(
        revision.id,
        {
          photos: ["a"],
          fuel: 2,
          brake_noise: true,
          odometer: q(10_000),
          complaint: "x",
        },
        { target: VEHICLE }
      );
      db.prepare(
        "UPDATE dynamicform_answer SET value_json = NULL WHERE field_code = 'photos'"
      ).run();
      db.prepare(
        "UPDATE dynamicform_answer SET value_int = NULL WHERE field_code = 'fuel'"
      ).run();
      db.prepare(
        "UPDATE dynamicform_answer SET value_bool = NULL WHERE field_code = 'brake_noise'"
      ).run();
      db.prepare(
        "UPDATE dynamicform_answer SET value_number = NULL WHERE field_code = 'odometer'"
      ).run();
      db.prepare(
        "UPDATE dynamicform_answer SET value_text = NULL WHERE field_code = 'complaint'"
      ).run();
      expect(Object.keys(forms.responses.get(saved.id)!.answers)).toEqual([]);
      expect(
        forms.responses.history({
          templateId: template.id,
          target: VEHICLE,
          fieldCode: "fuel",
        })
      ).toEqual([]);
    }
  );
});
