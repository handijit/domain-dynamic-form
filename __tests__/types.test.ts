import type { Id } from "@handijitcom/data";
import type { Qty4 } from "@handijitcom/decimal";
import { describe, expect, expectTypeOf, test } from "vitest";

import {
  checkAnswer,
  DynamicFormError,
  isDynamicFormError,
} from "../lib/index";
import type {
  AnswerValue,
  DynamicFormEvent,
  DynamicFormEventType,
  Field,
  ResponseId,
  RevisionId,
  RevisionSummary,
  TemplateId,
  TemplateInput,
  TemplateRow,
} from "../lib/index";
import type { DynamicFormService, SubjectMover } from "../lib/sqlite";
import { createEventLog, templateInput } from "../lib/testing";
import { openForms } from "./support/db";

describe("type surface", () => {
  test("should brand the ids by entity and keep them plain strings", () => {
    expectTypeOf<TemplateId>().toEqualTypeOf<Id<"dynamicform.template">>();
    expectTypeOf<RevisionId>().toEqualTypeOf<Id<"dynamicform.revision">>();
    expectTypeOf<ResponseId>().toEqualTypeOf<Id<"dynamicform.response">>();
    expectTypeOf<ResponseId>().not.toEqualTypeOf<TemplateId>();
    expectTypeOf<TemplateId>().toExtend<string>();
  });

  test("should narrow a field by its kind", () => {
    const field = {} as Field;
    if (field.kind === "measurement") {
      expectTypeOf(field.lower).toEqualTypeOf<Qty4 | null>();
    }
    if (field.kind === "choice") {
      expectTypeOf(field.multiple).toEqualTypeOf<boolean>();
    }
  });

  test("should narrow an answer check by ok", () => {
    const { fields } = { fields: [] as Field[] };
    expect(fields).toEqual([]);
    const result = checkAnswer(
      {
        kind: "yes_no",
        code: "a",
        label: "A",
        section: "",
        help: "",
        required: false,
        normal: null,
      },
      true
    );
    if (result.ok)
      expectTypeOf(result.value).toEqualTypeOf<AnswerValue | null>();
    else expectTypeOf(result.message).toEqualTypeOf<string>();
    expect(result).toEqual({ ok: true, value: true });
  });

  test("should carry no sensitive flag and a day for every revision", () => {
    expectTypeOf<TemplateRow>().not.toHaveProperty("sensitive");
    expectTypeOf<TemplateInput>().not.toHaveProperty("sensitive");
    expectTypeOf<RevisionSummary["effectiveFrom"]>().toEqualTypeOf<string>();
  });

  test("should narrow an event log by type", () => {
    const log = createEventLog();
    type Published = ReturnType<
      typeof log.of<"dynamicform.template.published">
    >;
    expectTypeOf<Published[number]["revisionNo"]>().toEqualTypeOf<number>();
    expectTypeOf<DynamicFormEventType>().toEqualTypeOf<
      DynamicFormEvent["type"]
    >();
    expect(log.of("dynamicform.template.saved")).toEqual([]);
  });

  test("should narrow a refusal", () => {
    const error: unknown = new DynamicFormError("m", "CONFLICT");
    if (isDynamicFormError(error))
      expectTypeOf(error.code).toEqualTypeOf<
        "INVALID" | "NOT_FOUND" | "CONFLICT"
      >();
    expect(isDynamicFormError(error)).toBe(true);
  });

  test("should type the service parts", () => {
    const { forms } = openForms();
    expectTypeOf(forms).toEqualTypeOf<DynamicFormService & SubjectMover>();
    expectTypeOf(
      forms.templates.save(templateInput("A")).id
    ).toEqualTypeOf<TemplateId>();
    const withoutFields = { id: null, code: "B", name: "B" };
    // @ts-expect-error a template needs its fields
    const save = () => forms.templates.save(withoutFields);
    expect(save).toThrow("Forma en az bir alan ekleyin.");
  });
});
