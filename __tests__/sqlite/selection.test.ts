import { describe, expect, test } from "vitest";

import { isDynamicFormError } from "../../lib/index";
import type { TemplateId } from "../../lib/index";
import { templateInput } from "../../lib/testing";
import {
  openForms,
  OTHER_ORDER,
  OTHER_VEHICLE,
  q,
  SIGNATURE,
  USER,
  VEHICLE,
  WORK_ORDER,
} from "../support/db";

const refusal = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (isDynamicFormError(error)) return error;
    throw error;
  }
  throw new Error("expected a refusal");
};

describe("a template's owner and target kinds, and templates.match", () => {
  test("keeps the kinds and refuses ones that are not codes", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(
      templateInput("BAKIM", {
        ownerKind: "maintenance",
        targetKind: "split_ac",
      })
    );
    expect(saved).toMatchObject({
      ownerKind: "maintenance",
      targetKind: "split_ac",
    });
    expect(forms.templates.save(templateInput("BOS"))).toMatchObject({
      ownerKind: "",
      targetKind: "",
    });
    const error = refusal(() =>
      forms.templates.save(
        templateInput("X", {
          ownerKind: "Bakım",
          targetKind: 5 as unknown as string,
        })
      )
    );
    expect(error.fields?.map((issue) => issue.field)).toEqual([
      "ownerKind",
      "targetKind",
    ]);
    expect(error.fields?.[0]?.message).toContain("Bağlı kayıt türü");
  });

  test("finds the active, published templates a record may take, the most restricted first", () => {
    const { forms } = openForms();
    const make = (
      code: string,
      extra: Parameters<typeof templateInput>[1] = {}
    ) => {
      const saved = forms.templates.save(templateInput(code, extra));
      forms.templates.publish(saved.id, 1);
      return saved;
    };
    const any = make("GENEL", { name: "Genel kontrol" });
    const maintenance = make("BAKIM", {
      name: "Bakım",
      ownerKind: "maintenance",
    });
    const split = make("SPLIT", {
      name: "Split bakım",
      ownerKind: "maintenance",
      targetType: "asset.object",
      targetKind: "split_ac",
    });
    make("KURULUM", { name: "Kurulum", ownerKind: "installation" });
    forms.templates.save(templateInput("TASLAK", { ownerKind: "maintenance" }));
    const passive = make("PASIF", { name: "Pasif" });
    forms.templates.setStatus(passive.id, 2, "passive");
    const ids = (input: Parameters<typeof forms.templates.match>[0]) =>
      forms.templates.match(input).map((row) => row.id);
    expect(
      ids({
        ownerKind: "maintenance",
        targetType: "asset.object",
        targetKind: "split_ac",
      })
    ).toEqual([split.id, maintenance.id, any.id]);
    expect(ids({ ownerKind: "maintenance", targetKind: "vrf" })).toEqual([
      maintenance.id,
      any.id,
    ]);
    expect(ids({})).toEqual([any.id]);
    expect(ids({ ownerKind: "maintenance", kind: "nope" })).toEqual([]);
    expect(forms.templates.match({ kind: "intake" })[0]?.revisionNo).toBe(1);
  });
});

describe("a revision's effective day", () => {
  test("publishes from today by default or from a given day, and picks the revision in force", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    // 13 November 2026 in Istanbul.
    const first = forms.templates.publish(saved.id, 1);
    expect(first.effectiveFrom).toBe("2026-11-13");
    const changed = forms.templates.save({
      ...templateInput("A", { name: "A yeni" }),
      id: saved.id,
      version: 2,
    });
    const second = forms.templates.publish(saved.id, changed.version, {
      effectiveFrom: "2027-01-01",
    });
    expect(forms.templates.revisions(saved.id)[0]?.effectiveFrom).toBe(
      "2027-01-01"
    );
    const inForce = (day?: string) =>
      forms.templates.revisionInForce(saved.id, day)?.id;
    expect(inForce()).toBe(first.id);
    expect(inForce("2026-12-31")).toBe(first.id);
    expect(inForce("2027-01-01")).toBe(second.id);
    expect(inForce("2026-11-12")).toBeUndefined();
    expect(forms.templates.revisionInForce("x" as TemplateId)).toBeNull();
    expect(
      refusal(() => forms.templates.revisionInForce(saved.id, "2026-02-30"))
        .fields
    ).toEqual([{ field: "day", message: "Gün geçerli bir tarih olmalı." }]);
    expect(
      refusal(() =>
        forms.templates.publish(saved.id, changed.version + 1, {
          effectiveFrom: "13.11.2026",
        })
      ).fields
    ).toEqual([
      {
        field: "effectiveFrom",
        message: "Yürürlük günü geçerli bir tarih olmalı.",
      },
    ]);
  });

  test("a revision in force from an earlier day than a later number wins on its days", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    const first = forms.templates.publish(saved.id, 1, {
      effectiveFrom: "2026-12-01",
    });
    let version = 2;
    const next = (name: string, effectiveFrom: string) => {
      version = forms.templates.save({
        ...templateInput("A", { name }),
        id: saved.id,
        version,
      }).version;
      const published = forms.templates.publish(saved.id, version, {
        effectiveFrom,
      });
      version += 1;
      return published;
    };
    const fix = next("A2", "2026-11-20");
    expect(forms.templates.revisionInForce(saved.id, "2026-11-25")?.id).toBe(
      fix.id
    );
    expect(forms.templates.revisionInForce(saved.id, "2026-12-05")?.id).toBe(
      first.id
    );
    // Same day: the higher number.
    const same = next("A3", "2026-12-01");
    expect(forms.templates.revisionInForce(saved.id, "2026-12-05")?.id).toBe(
      same.id
    );
    expect(forms.templates.revisionInForce(saved.id, "2026-11-19")).toBeNull();
  });

  test("a time zone other than Istanbul's moves today", () => {
    const { forms } = openForms({ timeZone: "Pacific/Pago_Pago" });
    const saved = forms.templates.save(templateInput("A"));
    // 07:00 UTC on 13 November is 20:00 on 12 November at UTC-11.
    expect(forms.templates.publish(saved.id, 1).effectiveFrom).toBe(
      "2026-11-12"
    );
  });
});

describe("responses.start", () => {
  test("opens a response on the revision in force for an owner and a target", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(
      templateInput("A", { targetType: "asset.object" })
    );
    const first = forms.templates.publish(saved.id, 1);
    const changed = forms.templates.save({
      ...templateInput("A", { name: "B", targetType: "asset.object" }),
      id: saved.id,
      version: 2,
    });
    const second = forms.templates.publish(saved.id, changed.version, {
      effectiveFrom: "2027-01-01",
    });
    const today = forms.responses.start({
      templateId: saved.id,
      owner: WORK_ORDER,
      target: VEHICLE,
      filledBy: USER,
      filledAt: "2026-11-13T08:00:00.000Z",
    });
    expect(today).toMatchObject({
      revisionId: first.id,
      owner: WORK_ORDER,
      target: VEHICLE,
      filledBy: USER,
      filledAt: "2026-11-13T08:00:00.000Z",
      answers: {},
    });
    expect(
      forms.responses.start({ templateId: saved.id, day: "2027-01-02" })
        .revisionId
    ).toBe(second.id);
  });

  test("refuses an unknown template, a bad day and a day without a revision in force", () => {
    const { forms } = openForms();
    expect(
      refusal(() => forms.responses.start({ templateId: "x" as TemplateId }))
        .code
    ).toBe("NOT_FOUND");
    expect(() =>
      forms.responses.start(
        null as unknown as Parameters<typeof forms.responses.start>[0]
      )
    ).toThrow(TypeError);
    const saved = forms.templates.save(templateInput("A", { name: "Kabul" }));
    expect(
      refusal(() => forms.responses.start({ templateId: saved.id })).message
    ).toBe(
      "“Kabul” formunun 2026-11-13 gününde yürürlükte bir sürümü yok. Formu yayımlayın ya da yürürlük gününü değiştirin."
    );
    forms.templates.publish(saved.id, 1);
    expect(
      refusal(() => forms.responses.start({ templateId: saved.id, day: "x" }))
        .fields
    ).toEqual([{ field: "day", message: "Gün geçerli bir tarih olmalı." }]);
  });
});

describe("responses.previousFor and responses.missingRequired", () => {
  test("reads the earlier responses about a target, the latest first", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    const revision = forms.templates.publish(saved.id, 1);
    const at = (day: string, fuel: number, target = VEHICLE) =>
      forms.responses.save(
        revision.id,
        { fuel },
        { target, filledAt: `2026-${day}T07:00:00.000Z` }
      );
    const a = at("01-10", 1);
    const b = at("03-10", 2);
    const c = at("06-10", 3);
    const d = at("09-10", 4);
    at("10-10", 0, OTHER_VEHICLE);
    const ids = (
      input: Partial<Parameters<typeof forms.responses.previousFor>[0]>
    ) =>
      forms.responses
        .previousFor({ templateId: saved.id, target: VEHICLE, ...input })
        .map((row) => row.id);
    expect(ids({})).toEqual([d.id, c.id, b.id]);
    expect(ids({ before: d.id, limit: 50 })).toEqual([c.id, b.id, a.id]);
    expect(ids({ before: a.id })).toEqual([]);
    expect(
      forms.responses.previousFor({
        templateId: saved.id,
        target: VEHICLE,
        limit: 1,
      })[0]?.answers.fuel?.value
    ).toBe(4);
    for (const limit of [0, 51, 1.5])
      expect(refusal(() => ids({ limit })).fields?.[0]?.field).toBe("limit");
    expect(
      refusal(() => ids({ target: { type: "bad", id: "x" } })).fields?.[0]
        ?.field
    ).toBe("target");
  });

  test("lists an owner's current responses with required fields still empty", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A", { name: "Kabul" }));
    const revision = forms.templates.publish(saved.id, 1);
    const open = forms.responses.save(
      revision.id,
      { brake_noise: true },
      { owner: WORK_ORDER }
    );
    forms.responses.save(
      revision.id,
      { brake_noise: true, odometer: q(10_000), signature: SIGNATURE },
      { owner: WORK_ORDER }
    );
    forms.responses.save(revision.id, {}, { owner: OTHER_ORDER });
    expect(forms.responses.missingRequired(WORK_ORDER)).toEqual([
      {
        responseId: open.id,
        templateId: saved.id,
        templateCode: "A",
        templateName: "Kabul",
        missing: [
          { code: "odometer", label: "Kilometre" },
          { code: "signature", label: "Müşteri imzası" },
        ],
      },
    ]);
    expect(
      refusal(() => forms.responses.missingRequired({ type: "x", id: "y" }))
        .fields
    ).toEqual([
      { field: "owner", message: "Yanıtın bağlı olduğu kayıt geçersiz." },
    ]);
  });
});
