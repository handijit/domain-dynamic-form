import { describe, expect, test } from "vitest";

import type { TemplateId } from "../../lib/index";
import { DYNAMIC_FORM_TEXTS, isDynamicFormError } from "../../lib/index";
import { sampleFields, templateInput } from "../../lib/testing";
import { openForms } from "../support/db";

const T = DYNAMIC_FORM_TEXTS.templates;

/** The refusal a call throws. */
const refusal = (call: () => unknown) => {
  try {
    call();
  } catch (error) {
    return error as { code: string; message: string; fields?: unknown };
  }
  throw new Error("nothing was refused");
};

describe("templates.save", () => {
  test("adds a template with its draft fields and tells it", () => {
    const { forms, log, db } = openForms();
    const saved = forms.templates.save(
      templateInput("KABUL", {
        name: "Araç kabul formu",
        targetType: "asset.object",
        description: "Atölye girişinde",
      })
    );
    expect(saved).toMatchObject({
      version: 1,
      code: "KABUL",
      name: "Araç kabul formu",
      kind: "intake",
      targetType: "asset.object",
      description: "Atölye girişinde",
      status: "active",
      revisionNo: null,
      latestRevision: null,
      unpublished: true,
    });
    expect(saved.fields).toHaveLength(8);
    expect(log.of("dynamicform.template.saved")).toEqual([
      { type: "dynamicform.template.saved", templateId: saved.id, isNew: true },
    ]);
    expect(
      db.prepare("SELECT code_key, search FROM dynamicform_template").get()
    ).toEqual({ code_key: "KABUL", search: "kabul arac kabul formu" });
  });

  test("opens one without a field yet, and publishes it once it has one", () => {
    const { forms } = openForms();
    const empty = forms.templates.save({ ...templateInput("A"), fields: [] });
    expect(empty).toMatchObject({ fields: [], unpublished: true });
    expect(forms.templates.get(empty.id)).toEqual(empty);
    expect(
      refusal(() => forms.templates.publish(empty.id, empty.version))
    ).toMatchObject({
      code: "INVALID",
      fields: [{ field: "fields", message: T.fieldsRequired }],
    });
    const filled = forms.templates.save({
      ...templateInput("A"),
      id: empty.id,
      version: empty.version,
    });
    expect(forms.templates.publish(filled.id, filled.version).revisionNo).toBe(
      1
    );
  });

  test("changes a template under its version", () => {
    const { forms, log } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    const changed = forms.templates.save({
      ...templateInput("A"),
      id: saved.id,
      version: saved.version,
      name: "Yeni ad",
      kind: "",
      fields: sampleFields().slice(0, 2),
    });
    expect(changed).toMatchObject({ version: 2, name: "Yeni ad", kind: "" });
    expect(changed.fields).toHaveLength(2);
    expect(log.of("dynamicform.template.saved").at(-1)?.isNew).toBe(false);
    expect(
      refusal(() =>
        forms.templates.save({
          ...templateInput("A"),
          id: saved.id,
          version: 1,
        })
      ).code
    ).toBe("VERSION_CONFLICT");
    expect(
      refusal(() =>
        forms.templates.save({ ...templateInput("A"), id: saved.id })
      )
    ).toMatchObject({
      code: "INVALID",
      message: DYNAMIC_FORM_TEXTS.common.versionRequired,
    });
  });

  test("refuses a missing template", () => {
    const { forms } = openForms();
    expect(
      refusal(() =>
        forms.templates.save({
          ...templateInput("A"),
          id: "0193a3c4-7e21-7a3b-9c4d-00000000dead" as TemplateId,
          version: 1,
        })
      )
    ).toMatchObject({ code: "NOT_FOUND", message: T.notFound });
  });

  test("keeps codes unique among live templates, in any case", () => {
    const { forms } = openForms();
    const first = forms.templates.save(templateInput("IŞIK"));
    const taken = refusal(() => forms.templates.save(templateInput("ışık")));
    expect(taken).toMatchObject({
      code: "INVALID",
      message: T.codeTaken,
      fields: [{ field: "code", message: T.codeTaken }],
    });
    // Its own code is no clash; a removed template's code is free again.
    // Saved back as it is: nothing changes, the version stays.
    const same = forms.templates.save({
      ...templateInput("IŞIK"),
      id: first.id,
      version: 1,
    });
    expect(same.version).toBe(1);
    forms.templates.remove(first.id, 1);
    expect(forms.templates.save(templateInput("ışık")).code).toBe("ışık");
  });

  test("collects every issue of the template and its fields", () => {
    const { forms } = openForms();
    const error = refusal(() =>
      forms.templates.save({
        id: null,
        code: " ",
        name: "x".repeat(201),
        kind: "Kabul Formu",
        targetType: "nesne",
        description: "x".repeat(2001),
        status: "archived" as "active",
        fields: [{ kind: "text", code: "A", label: "" }],
      })
    );
    expect(isDynamicFormError(error)).toBe(true);
    expect(error.code).toBe("INVALID");
    expect(error.message).toBe(T.codeRequired);
    expect(
      (error.fields as { field: string }[]).map((issue) => issue.field)
    ).toEqual([
      "code",
      "name",
      "description",
      "kind",
      "targetType",
      "status",
      "fields.0.code",
      "fields.0.label",
    ]);
    expect(
      (
        refusal(() =>
          forms.templates.save({
            id: null,
            code: 5 as unknown as string,
            name: undefined as unknown as string,
            kind: 3 as unknown as string,
            targetType: 4 as unknown as string,
            fields: sampleFields(),
          })
        ).fields as { field: string; message: string }[]
      ).map((issue) => issue.field)
    ).toEqual(["code", "name", "kind", "targetType"]);
    expect(
      refusal(() =>
        forms.templates.save({ ...templateInput("A"), code: "x".repeat(65) })
      ).message
    ).toBe("Form kodu en çok 64 karakter olabilir.");
    expect(
      refusal(() =>
        forms.templates.save({
          ...templateInput("A"),
          targetType: `a.${"b".repeat(63)}`,
        })
      ).message
    ).toBe(T.targetTypeInvalid);
    expect(() => forms.templates.save(null as never)).toThrow(TypeError);
  });

  test("lists live templates by name in Turkish order, filtered", () => {
    const { forms } = openForms();
    forms.templates.save(
      templateInput("C", { name: "Çıkış kontrolü", kind: "checklist" })
    );
    forms.templates.save(templateInput("B", { name: "Bakım formu" }));
    const passive = forms.templates.save(
      templateInput("I", { name: "İş güvenliği", status: "passive" })
    );
    forms.templates.save(templateInput("Z", { name: "Bakım formu" }));
    expect(forms.templates.list().map((row) => row.code)).toEqual([
      "B",
      "Z",
      "C",
      "I",
    ]);
    expect(
      forms.templates.list({ kind: "checklist" }).map((row) => row.code)
    ).toEqual(["C"]);
    expect(forms.templates.list({ status: "passive" })[0]?.id).toBe(passive.id);
    expect(
      forms.templates.list({ query: "çıkış KONT" }).map((row) => row.code)
    ).toEqual(["C"]);
    expect(forms.templates.list({ query: "ontrol" })).toEqual([]);
    expect(forms.templates.list({ query: "  " })).toHaveLength(4);
  });

  test("finds a template by code in any case, and by id", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("ışık"));
    expect(forms.templates.byCode("IŞIK")?.id).toBe(saved.id);
    expect(forms.templates.byCode("yok")).toBeNull();
    expect(forms.templates.byCode(5 as unknown as string)).toBeNull();
    expect(forms.templates.get(saved.id)?.code).toBe("ışık");
    expect(forms.templates.get(5 as unknown as TemplateId)).toBeNull();
  });
});

describe("templates.publish", () => {
  test("makes the draft revision 1, 2 … and answers the latest when nothing moved", () => {
    const { forms, log } = openForms();
    const saved = forms.templates.save(templateInput("KABUL"));
    const first = forms.templates.publish(saved.id, 1);
    expect(first).toMatchObject({
      templateId: saved.id,
      revisionNo: 1,
      code: "KABUL",
      name: "KABUL formu",
      effectiveFrom: "2026-11-13",
    });
    expect(first.fields).toEqual(saved.fields);
    // A revision is a part of its template: publishing moves the template's version.
    expect(forms.templates.get(saved.id)).toMatchObject({
      version: 2,
      revisionNo: 1,
      unpublished: false,
      latestRevision: { id: first.id, revisionNo: 1 },
    });
    expect(forms.templates.publish(saved.id, 2).id).toBe(first.id);
    expect(forms.templates.get(saved.id)?.version).toBe(2);
    expect(log.of("dynamicform.template.published")).toHaveLength(1);

    const changed = forms.templates.save({
      ...templateInput("KABUL"),
      id: saved.id,
      version: 2,
      fields: sampleFields().slice(1),
    });
    expect(changed.unpublished).toBe(true);
    const second = forms.templates.publish(saved.id, changed.version);
    expect(second.revisionNo).toBe(2);
    expect(second.fields).toHaveLength(7);
    // The first revision never changes.
    expect(forms.templates.revision(first.id)?.fields).toHaveLength(8);
    expect(
      forms.templates.revisions(saved.id).map((row) => row.revisionNo)
    ).toEqual([2, 1]);
    expect(forms.templates.latestRevision(saved.id)?.id).toBe(second.id);
    expect(log.of("dynamicform.template.published").at(-1)).toEqual({
      type: "dynamicform.template.published",
      templateId: saved.id,
      revisionId: second.id,
      revisionNo: 2,
    });
  });

  test("publishes again when only the name moved", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    forms.templates.publish(saved.id, 1);
    forms.templates.save({
      ...templateInput("A"),
      id: saved.id,
      version: 2,
      name: "Yeni",
    });
    expect(forms.templates.publish(saved.id, 3)).toMatchObject({
      revisionNo: 2,
      name: "Yeni",
    });
  });

  test("refuses an old version, a missing template and a removed one", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    expect(refusal(() => forms.templates.publish(saved.id, 2))).toMatchObject({
      code: "VERSION_CONFLICT",
    });
    expect(refusal(() => forms.templates.publish(saved.id, 0))).toMatchObject({
      code: "INVALID",
    });
    forms.templates.remove(saved.id, 1);
    expect(refusal(() => forms.templates.publish(saved.id, 2))).toMatchObject({
      code: "NOT_FOUND",
    });
    expect(
      refusal(() => forms.templates.publish(5 as unknown as TemplateId, 1)).code
    ).toBe("NOT_FOUND");
  });

  test("answers null for a revision or a latest revision there is none of", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    expect(forms.templates.latestRevision(saved.id)).toBeNull();
    expect(
      forms.templates.latestRevision(5 as unknown as TemplateId)
    ).toBeNull();
    expect(forms.templates.revision(saved.id as never)).toBeNull();
    expect(forms.templates.revision(5 as never)).toBeNull();
    expect(forms.templates.revisions(saved.id)).toEqual([]);
  });

  test("refuses a stored field list this version cannot read, without crashing", () => {
    const { forms, db } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    const revision = forms.templates.publish(saved.id, 1);
    db.prepare("UPDATE dynamicform_revision SET fields = ?").run(
      '[{"kind":"barcode","code":"x","label":"X"}]'
    );
    db.prepare("UPDATE dynamicform_template SET fields = ?").run("[1]");
    expect(refusal(() => forms.templates.revision(revision.id))).toMatchObject({
      code: "CONFLICT",
      message: T.unreadable,
    });
    expect(refusal(() => forms.templates.get(saved.id))).toMatchObject({
      code: "CONFLICT",
      message: T.unreadable,
    });
  });
});

describe("templates.setStatus, remove and restore", () => {
  test("a passive template keeps its revisions", () => {
    const { forms } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    const passive = forms.templates.setStatus(saved.id, 1, "passive");
    expect(passive).toMatchObject({ status: "passive", version: 2 });
    expect(
      refusal(() => forms.templates.setStatus(saved.id, 2, "gone" as "active"))
    ).toMatchObject({ code: "INVALID", message: T.statusInvalid });
  });

  test("a removed template comes back while its code is free", () => {
    const { forms, log } = openForms();
    const saved = forms.templates.save(templateInput("A"));
    forms.templates.remove(saved.id, 1);
    expect(forms.templates.get(saved.id)).toBeNull();
    expect(log.of("dynamicform.template.removed")).toEqual([
      { type: "dynamicform.template.removed", templateId: saved.id },
    ]);
    const other = forms.templates.save(templateInput("a"));
    expect(refusal(() => forms.templates.restore(saved.id, 2))).toMatchObject({
      code: "CONFLICT",
      message: T.codeTaken,
    });
    forms.templates.remove(other.id, 1);
    expect(forms.templates.restore(saved.id, 2)).toMatchObject({ version: 3 });
    expect(
      refusal(() => forms.templates.restore(5 as unknown as TemplateId, 1)).code
    ).toBe("NOT_FOUND");
    expect(
      refusal(() =>
        forms.templates.restore(
          "0193a3c4-7e21-7a3b-9c4d-00000000dead" as TemplateId,
          1
        )
      ).code
    ).toBe("NOT_FOUND");
    // A live template is no restore.
    expect(refusal(() => forms.templates.restore(saved.id, 3)).code).toBe(
      "NOT_DELETED"
    );
  });
});
