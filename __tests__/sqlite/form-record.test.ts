import { engineChannels, serviceRecordOps } from "@handijitcom/engine-kit";
import type { RecordServiceRow } from "@handijitcom/engine-kit";
import { describe, expect, test } from "vitest";

import {
  formChannels,
  formOperations,
  formTemplateRecord,
} from "../../lib/index";
import type { TemplateId } from "../../lib/index";
import { formOps, formTemplateService } from "../../lib/sqlite";
import type { FormOpsOptions } from "../../lib/sqlite";
import { sampleTable } from "../../lib/testing";
import { openForms, OTHER_ORDER, q, VEHICLE, WORK_ORDER } from "../support/db";

// The service engine's `forms` module as an engine declares it with this package; the first test
// is its own (`__tests__/sqlite/forms.test.ts`) with the results it expects unchanged.

const KINDS = [
  { value: "intake", label: "Kabul" },
  { value: "field", label: "Saha" },
  { value: "measurement", label: "Ölçüm" },
  { value: "checklist", label: "Kontrol listesi" },
];

const FORM_TEMPLATE = formTemplateRecord({
  kinds: KINDS,
  targetKind: { field: "object_type", label: { term: "objectType" } },
  ownerKind: { field: "work_order_type", label: "İş emri türü" },
});

const MISSING = "01a26e49-0000-7000-8000-000000000000";

type Answered = {
  ok: boolean;
  value?: unknown;
  row?: Record<string, unknown>;
  code?: string;
  message?: string;
  fields?: { field: string; message: string }[];
  details?: Record<string, unknown>;
};
type Page = { rows: Record<string, unknown>[]; total: number };

const engine = (options: Partial<FormOpsOptions> = {}, isOn = true) => {
  const { forms, data, db, log } = openForms();
  const steps: string[] = [];
  const track = <T>(label: string, work: () => T): T => {
    const result = data.transaction(work);
    steps.push(label);
    return result;
  };
  const ops = {
    ...serviceRecordOps(
      FORM_TEMPLATE,
      formTemplateService(forms, {
        targetType: "asset.object",
        ownerKindField: "work_order_type",
        targetKindField: "object_type",
      }),
      { track }
    ),
    ...formOps(
      {
        isModuleOn: () => isOn,
        track,
        transaction: (work) => data.transaction(work),
      },
      forms,
      { targetType: "asset.object", ...options }
    ),
  };
  const call = <T = Answered>(channel: string, input?: unknown): T =>
    ops[channel]!(input) as T;
  const valueOf = <T>(channel: string, input?: unknown): T => {
    const answer = call(channel, input);
    expect(answer).toMatchObject({ ok: true });
    return answer.value as T;
  };
  const rowOf = (channel: string, input?: unknown) => {
    const answer = call(channel, input);
    expect(answer).toMatchObject({ ok: true });
    return answer.row as Record<string, unknown> & { version: number };
  };
  return { forms, db, log, ops, steps, call, valueOf, rowOf };
};

type Engine = ReturnType<typeof engine>;

/** An intake form as a sector package installs it, and a general checklist. */
const install = ({ forms }: Engine): TemplateId => {
  const template = forms.templates.save({
    id: null,
    code: "KABUL",
    name: "Araç kabul formu",
    kind: "intake",
    targetType: "asset.object",
    targetKind: "vehicle",
    ownerKind: "bakim",
    fields: [
      {
        kind: "number",
        code: "km",
        label: "Kilometre",
        unit: "km",
        required: true,
      },
      {
        kind: "yes_no",
        code: "warning_light",
        label: "Uyarı lambası",
        normal: false,
      },
    ],
  });
  forms.templates.save({
    id: null,
    code: "GENEL",
    name: "Genel kontrol",
    kind: "checklist",
    fields: [{ kind: "yes_no", code: "ok", label: "Tamam mı?" }],
  });
  return template.id;
};

describe("the service engine's forms module on the bridge", () => {
  test("lists, changes, publishes and fills a template; the previous answers stand beside", () => {
    const world = engine();
    const { call, rowOf, valueOf } = world;
    expect(call("forms.template:save", { name: "Kodsuz" }).code).toBe(
      "INVALID"
    );
    const id = install(world);
    const template = rowOf("forms.template:get", id);
    expect(call("forms.template:get", MISSING).code).toBe("NOT_FOUND");
    expect(template).toMatchObject({
      kind: "intake",
      object_type: "vehicle",
      work_order_type: "bakim",
      revision_no: null,
    });
    const renamed = rowOf("forms.template:save", {
      id,
      version: template.version,
      name: "Kabul formu",
    });
    expect(renamed).toMatchObject({
      name: "Kabul formu",
      object_type: "vehicle",
    });
    expect(call<Page>("forms.template:list", { search: "kabul" }).total).toBe(
      1
    );
    expect(
      call<Page>("forms.template:list", { filters: { kind: ["checklist"] } })
        .rows
    ).toMatchObject([{ object_type: null, work_order_type: null }]);
    expect(
      call<Page>("forms.template:list", { filters: { kind: ["field"] } }).total
    ).toBe(0);
    expect(
      call<Page>("forms.template:list", { filters: { kind: ["intake"] } }).total
    ).toBe(1);
    expect(call<Page>("forms.template:list", {}).total).toBe(2);

    expect(
      valueOf<number>("forms.template.publish", {
        id,
        version: renamed.version,
      })
    ).toBe(1);
    const published = rowOf("forms.template:get", id);
    expect(published.revision_no).toBe(1);
    expect(
      valueOf<number>("forms.template.publish", {
        id,
        version: published.version,
        effectiveFrom: "2027-01-01",
      })
    ).toBe(1);

    const first = valueOf<string>("forms.response.start", {
      template: id,
      owner: WORK_ORDER,
      target: VEHICLE,
    });
    const answered = valueOf<{ version: number; outOfNormal: string[] }>(
      "forms.response.answer",
      {
        id: first,
        version: 1,
        values: { km: 1_250_000_000, warning_light: true },
      }
    );
    expect(answered.outOfNormal).toEqual(["warning_light"]);
    const second = valueOf<string>("forms.response.start", {
      ownerKind: "bakim",
      targetKind: "vehicle",
      kind: "intake",
      owner: OTHER_ORDER,
      target: VEHICLE,
    });
    expect(second).not.toBe(first);
    expect(
      valueOf<string>("forms.response.start", {
        ownerKind: "bakim",
        targetKind: "vehicle",
        owner: OTHER_ORDER,
      })
    ).toHaveLength(36);
    expect(
      call("forms.response.start", { kind: "field", owner: OTHER_ORDER })
    ).toMatchObject({
      code: "NOT_FOUND",
      details: { reason: "noTemplate" },
    });
    expect(
      call("forms.response.answer", { id: MISSING, version: 1, values: {} })
    ).toMatchObject({
      code: "NOT_FOUND",
      details: { reason: "responseNotFound" },
    });
    const previous = valueOf<{ id: string; fields: { code: string }[] }[]>(
      "forms.response.previous",
      {
        target: VEHICLE.id,
        template: id,
      }
    );
    expect(previous.map((row) => row.id)).toContain(first);
    // Each with the fields it was filled on: a screen reads and compares it by them.
    expect(previous.every((row) => row.fields.length > 0)).toBe(true);
    expect(
      valueOf<unknown[]>("forms.response.previous", {
        target: VEHICLE.id,
        template: id,
        limit: 1,
      })
    ).toHaveLength(1);

    const current = rowOf("forms.template:get", id);
    const removed = rowOf("forms.template:remove", {
      id,
      version: current.version,
    });
    expect(
      rowOf("forms.template:restore", { id, version: removed.version }).code
    ).toBe("KABUL");
  });
});

describe("formTemplateRecord", () => {
  test("declares the service engine's record", () => {
    expect(FORM_TEMPLATE).toMatchObject({
      id: "form_template",
      module: "forms",
      channel: "forms.template",
      terms: { one: "formTemplate", many: "formTemplate.plural" },
      title: "name",
      import: false,
      export: false,
      print: false,
    });
    expect(Object.keys(FORM_TEMPLATE.fields)).toEqual([
      "code",
      "name",
      "kind",
      "object_type",
      "work_order_type",
      "revision_no",
      "effective_from",
    ]);
    expect(FORM_TEMPLATE.fields.kind).toMatchObject({ default: "intake" });
    expect(FORM_TEMPLATE.list.columns.map(({ field }) => field)).toEqual([
      "code",
      "name",
      "revision_no",
      "effective_from",
    ]);
    expect(FORM_TEMPLATE.list.filters?.map(({ id }) => id)).toEqual(["kind"]);
  });

  test("shows and filters by a kind the engine lists, under its own names and words", () => {
    const record = formTemplateRecord({
      kinds: [{ value: "card", label: "Kart" }],
      targetKind: {
        field: "service_group",
        label: "Hizmet grubu",
        options: [{ value: "color", label: "Boya" }],
      },
      id: "card_template",
      module: "cards",
      channel: "cards.template",
      terms: { one: "cardTemplate", many: "cardTemplate.plural" },
      texts: { record: { name: "Kart adı" } },
    });
    expect(record).toMatchObject({ id: "card_template", module: "cards" });
    expect(record.fields.name?.label).toBe("Kart adı");
    expect(record.list.columns.map(({ field }) => field)).toContain(
      "service_group"
    );
    expect(record.list.filters?.map(({ id }) => id)).toEqual([
      "kind",
      "service-group",
    ]);
    expect(() => formTemplateRecord({ kinds: [] })).toThrow("needs options");
  });
});

describe("formTemplateService", () => {
  const query = (overrides: object = {}) => ({
    search: "",
    filters: {},
    sort: { field: "name", direction: "asc" as const },
    offset: 0,
    limit: 100,
    ...overrides,
  });

  test("orders by the column asked for, in Turkish order, a page at a time", () => {
    const { forms } = openForms();
    const add = (code: string, name: string, ownerKind: string) =>
      forms.templates.save({
        id: null,
        code,
        name,
        kind: "intake",
        ownerKind,
        fields: [{ kind: "yes_no", code: "ok", label: "Tamam mı?" }],
      });
    add("C1", "Çay", "b");
    add("A1", "Dede", "c");
    add("B1", "Cam", "a");
    const service = formTemplateService(forms, {
      targetType: null,
      ownerKindField: "owner_kind",
    });
    const codes = (overrides: object) =>
      service.list(query(overrides)).rows.map(({ code }) => code);
    expect(codes({})).toEqual(["B1", "C1", "A1"]);
    expect(codes({ sort: { field: "name", direction: "desc" } })).toEqual([
      "A1",
      "C1",
      "B1",
    ]);
    expect(codes({ sort: { field: "code", direction: "asc" } })).toEqual([
      "A1",
      "B1",
      "C1",
    ]);
    expect(codes({ sort: { field: "owner_kind", direction: "asc" } })).toEqual([
      "B1",
      "C1",
      "A1",
    ]);
    expect(codes({ filters: { "owner-kind": ["c", "a"] } })).toEqual([
      "B1",
      "A1",
    ]);
    expect(codes({ filters: { kind: [] } })).toHaveLength(3);
    expect(service.list(query({ offset: 1, limit: 1 }))).toMatchObject({
      total: 3,
      rows: [{ code: "C1", owner_kind: "b" }],
    });
  });

  test("serves only its own kinds when it is given them", () => {
    const world = engine();
    const id = install(world);
    const service = formTemplateService(world.forms, {
      targetType: null,
      kinds: ["checklist"],
    });
    expect(service.list(query()).rows.map(({ code }) => code)).toEqual([
      "GENEL",
    ]);
    expect(service.get(id)).toBeNull();
    expect(service.get(service.list(query()).rows[0]!.id)).toMatchObject({
      code: "GENEL",
    });
  });

  test("a save from the card changed a passive template back to active and emptied its description", () => {
    const { forms, rowOf } = engine();
    const made = forms.templates.save({
      id: null,
      code: "ESKI",
      name: "Eski form",
      kind: "intake",
      ownerKind: "bakim",
      description: "2025 düzeni",
      status: "passive",
      fields: [{ kind: "yes_no", code: "ok", label: "Tamam mı?" }],
    });
    rowOf("forms.template:save", {
      id: made.id,
      version: made.version,
      name: "Yeni ad",
    });
    expect(forms.templates.get(made.id)).toMatchObject({
      name: "Yeni ad",
      status: "passive",
      description: "2025 düzeni",
      // It was for any record: a rename does not narrow it.
      targetType: null,
      ownerKind: "bakim",
    });
  });

  test("a record without the kinds' fields leaves them as they are", () => {
    const world = engine();
    const id = install(world);
    const service = formTemplateService(world.forms, {
      targetType: "asset.object",
    });
    const previous = service.get(id) as RecordServiceRow;
    service.save({ id, version: 1, values: { name: "Kabul" } }, previous);
    expect(world.forms.templates.get(id)).toMatchObject({
      name: "Kabul",
      ownerKind: "bakim",
      targetKind: "vehicle",
    });
  });

  test("the record opens a template whose fields come later", () => {
    const { rowOf, call } = engine();
    const { row } = call("forms.template:save", { code: "BOS", name: "Boş" });
    const { id, version } = row as { id: string; version: number };
    expect(rowOf("forms.template:get", id)).toMatchObject({
      name: "Boş",
      revision_no: null,
    });
    expect(call("forms.template.publish", { id, version })).toMatchObject({
      code: "INVALID",
      fields: [{ field: "fields" }],
    });
  });

  test("names the record's own field in a refusal, and passes a fault as it is", () => {
    const world = engine();
    const id = install(world);
    expect(
      world.call("forms.template:save", {
        id,
        version: 1,
        object_type: "Büyük Araç",
      })
    ).toMatchObject({
      code: "INVALID",
      fields: [{ field: "object_type" }],
    });
    expect(
      world.call("forms.template:save", { id, version: 1, code: "genel" })
    ).toMatchObject({ code: "INVALID", fields: [{ field: "code" }] });
    expect(
      world.call("forms.template:save", { id, version: 9, name: "X" }).code
    ).toBe("VERSION_CONFLICT");
  });
});

describe("formOps", () => {
  test("answers each channel of its list, under the engine's prefix", () => {
    expect(Object.keys(formOperations()).sort()).toEqual(
      Object.values(formChannels()).sort()
    );
    const { ops } = engine({ channel: "cards" });
    for (const channel of Object.keys(formOperations("cards")))
      expect(ops[channel]).toBeTypeOf("function");
    expect(formChannels("cards").start).toBe("cards.response.start");
    expect(engineChannels({ operations: formOperations() }).writes).toEqual([
      "forms.template.publish",
      "forms.template.fields.save",
      "forms.response.start",
      "forms.response.answer",
    ]);
  });

  test("is refused with its module off", () => {
    const { call } = engine({ module: "cards" }, false);
    expect(call("forms.template.fields.get", { id: MISSING }).code).toBe(
      "ENGINE_MODULE_OFF"
    );
  });

  test("makes a template with its fields and edits them under its version", () => {
    const { forms, call, valueOf, steps } = engine();
    const made = valueOf<{ id: TemplateId; version: number }>(
      "forms.template.fields.save",
      {
        code: "RENK",
        name: "Renk kartı",
        kind: "intake",
        targetKind: "vehicle",
        ownerKind: "bakim",
        fields: [sampleTable()],
      }
    );
    expect(forms.templates.get(made.id)).toMatchObject({
      targetType: "asset.object",
      targetKind: "vehicle",
      ownerKind: "bakim",
      fields: [{ kind: "table" }],
    });
    const passive = forms.templates.setStatus(made.id, 1, "passive");
    const read = valueOf<{ version: number; fields: unknown[] }>(
      "forms.template.fields.get",
      { id: made.id }
    );
    expect(read).toMatchObject({ id: made.id, version: passive.version });
    valueOf("forms.template.fields.save", {
      id: made.id,
      version: read.version,
      fields: [...read.fields, { kind: "text", code: "note", label: "Not" }],
    });
    expect(forms.templates.get(made.id)).toMatchObject({
      code: "RENK",
      status: "passive",
      fields: [{ code: "tones" }, { code: "note" }],
    });
    expect(steps).toEqual(["Form alanları değişti", "Form alanları değişti"]);
    expect(
      call("forms.template.fields.save", {
        id: made.id,
        version: read.version,
        fields: read.fields,
      }).code
    ).toBe("VERSION_CONFLICT");
    expect(
      call("forms.template.fields.save", { id: made.id, fields: read.fields })
    ).toMatchObject({ code: "INVALID", fields: [{ field: "version" }] });
    for (const channel of [
      "forms.template.fields.get",
      "forms.template.fields.save",
    ])
      expect(
        call(channel, { id: MISSING, version: 1, fields: [] })
      ).toMatchObject({
        code: "NOT_FOUND",
        details: { reason: "templateNotFound" },
      });
    expect(call("forms.template.fields.save", {})).toMatchObject({
      code: "INVALID",
      fields: [{ field: "code" }, { field: "name" }, { field: "fields" }],
    });
  });

  test("holds a kind of form to the fields the engine allows it", () => {
    const { call } = engine({
      maxFields: { measurement: 1 },
      texts: { operations: { tooManyFields: "En çok {max} alan." } },
    });
    const save = (kind: string) =>
      call("forms.template.fields.save", {
        code: kind,
        name: kind,
        kind,
        fields: [
          { kind: "yes_no", code: "a", label: "A" },
          { kind: "yes_no", code: "b", label: "B" },
        ],
      });
    expect(save("measurement")).toMatchObject({
      code: "INVALID",
      fields: [{ field: "fields", message: "En çok 1 alan." }],
      details: { reason: "tooManyFields" },
    });
    expect(save("intake").ok).toBe(true);
  });

  test("matches the form a screen fills, with each field's normal answer", () => {
    const world = engine();
    const id = install(world);
    const match = (input: object) =>
      world.valueOf<{ template: string; fields: unknown[] } | null>(
        "forms.template.match",
        { kind: "intake", ownerKind: "bakim", targetKind: "vehicle", ...input }
      );
    expect(match({})).toBeNull();
    world.forms.templates.publish(id, 1, { effectiveFrom: "2026-12-01" });
    // Published, but in force from a later day.
    expect(match({})).toBeNull();
    const draft = world.forms.templates.get(id)!;
    const saved = world.forms.templates.save({ ...draft, name: "Kabul" });
    world.forms.templates.publish(id, saved.version);
    expect(match({})).toMatchObject({
      template: id,
      name: "Kabul",
      fields: [
        { code: "km", normalAnswer: null },
        { code: "warning_light", normalAnswer: false },
      ],
    });
    expect(match({ kind: "field" })).toBeNull();
    expect(
      world.valueOf("forms.template.match", { kind: "intake" })
    ).toBeNull();
  });

  test("a response started by the owner's kind alone missed the template the screen had matched", () => {
    const { forms, valueOf } = engine();
    const template = forms.templates.save({
      id: null,
      code: "BAKIM",
      name: "Bakım",
      kind: "maintenance",
      targetType: "asset.object",
      ownerKind: "bakim",
      fields: [{ kind: "yes_no", code: "ok", label: "Tamam mı?" }],
    });
    forms.templates.publish(template.id, 1);
    const asked = { kind: "maintenance", ownerKind: "bakim" };
    expect(valueOf("forms.template.match", asked)).toMatchObject({
      template: template.id,
    });
    const started = valueOf<never>("forms.response.start", {
      ...asked,
      owner: WORK_ORDER,
    });
    expect(forms.responses.get(started)?.templateId).toBe(template.id);
  });

  test("gives an earlier response's answers to a screen, and starts one with them", () => {
    const world = engine();
    const id = install(world);
    world.forms.templates.publish(id, 1);
    const first = world.valueOf<string>("forms.response.start", {
      template: id,
      owner: WORK_ORDER,
      target: VEHICLE,
    });
    world.valueOf("forms.response.answer", {
      id: first,
      version: 1,
      values: { km: q(1_250_000_000) },
    });
    const filled = {
      from: first,
      answers: { km: 1_250_000_000, warning_light: false },
      skipped: [],
    };
    expect(
      world.valueOf("forms.response.prefill", {
        template: id,
        target: VEHICLE.id,
      })
    ).toMatchObject({
      ...filled,
      fields: [{ code: "km" }, { code: "warning_light", normalAnswer: false }],
    });
    expect(
      world.valueOf("forms.response.prefill", {
        template: id,
        from: first,
        day: "2026-11-13",
      })
    ).toMatchObject(filled);
    const second = world.valueOf<never>("forms.response.start", {
      template: id,
      owner: OTHER_ORDER,
      target: VEHICLE,
      prefillFrom: "previous",
    });
    expect(world.forms.responses.get(second)?.answers.km?.value).toBe(
      1_250_000_000
    );
    expect(world.steps).toEqual([
      "Form açıldı",
      "Form yanıtlandı",
      "Form açıldı",
    ]);
  });

  test("starts a response at the engine's own moment when it has one", () => {
    const past = "2026-10-01T08:30:00.000Z";
    const { forms, valueOf } = engine({ now: () => past });
    const template = valueOf<{ id: string; version: number }>(
      "forms.template.fields.save",
      {
        code: "GÜN",
        name: "Günlük",
        kind: "field",
        fields: [{ kind: "text", code: "not", label: "Not" }],
      }
    );
    valueOf("forms.template.publish", template);
    const id = valueOf<never>("forms.response.start", {
      template: template.id,
      owner: OTHER_ORDER,
    });
    expect(forms.responses.get(id)?.filledAt).toBe(past);
  });

  test("refuses an input of the wrong shape by its fields", () => {
    const { call } = engine();
    const fieldsOf = (channel: string, input: unknown) => {
      const answer = call(channel, input);
      expect(answer.code).toBe("INVALID");
      return answer.fields?.map(({ field }) => field);
    };
    expect(fieldsOf("forms.template.publish", undefined)).toEqual(["id"]);
    expect(
      fieldsOf("forms.template.publish", { id: " ", effectiveFrom: 5 })
    ).toEqual(["id", "effectiveFrom"]);
    expect(fieldsOf("forms.response.start", { kind: 1, target: null })).toEqual(
      ["kind", "owner", "target"]
    );
    expect(fieldsOf("forms.response.answer", { id: "x", values: [] })).toEqual([
      "values",
    ]);
  });
});
