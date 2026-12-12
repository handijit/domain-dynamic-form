import { describe, expect, test } from "vitest";

import {
  DYNAMIC_FORM_TEXTS,
  DynamicFormError,
  fillText,
  formatNumber,
  invalidFields,
  isDynamicFormError,
  mergeDynamicFormTexts,
  reviveDynamicFormError,
} from "../../lib/index";

describe("DynamicFormError", () => {
  test("is data's ServiceError with its own name, code and fields", () => {
    const error = new DynamicFormError("Olmadı", "CONFLICT", {
      fields: [{ field: "code", message: "Olmadı" }],
    });
    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      name: "DynamicFormError",
      code: "CONFLICT",
      message: "Olmadı",
    });
    expect(error.fields).toEqual([{ field: "code", message: "Olmadı" }]);
    expect(isDynamicFormError(error)).toBe(true);
    expect(isDynamicFormError(new Error("x"))).toBe(false);
    expect(isDynamicFormError(null)).toBe(false);
    expect(new DynamicFormError("m", "INVALID").fields).toEqual([]);
  });

  test("comes back from a failure that crossed a process", () => {
    const revived = reviveDynamicFormError({
      name: "DynamicFormError",
      code: "NOT_FOUND",
      message: "Yok",
      fields: [{ field: "id", message: "Yok" }],
      details: { id: "x" },
    });
    expect(revived).toBeInstanceOf(DynamicFormError);
    expect(revived).toMatchObject({
      code: "NOT_FOUND",
      message: "Yok",
      details: { id: "x" },
    });
    expect(isDynamicFormError(revived)).toBe(true);
  });

  test("invalidFields takes the first issue's sentence, or the fallback", () => {
    expect(
      invalidFields(
        [
          { field: "a", message: "Birinci" },
          { field: "b", message: "İkinci" },
        ],
        "Genel"
      )
    ).toMatchObject({ code: "INVALID", message: "Birinci" });
    const empty = invalidFields([], "Genel");
    expect(empty).toMatchObject({
      code: "INVALID",
      message: "Genel",
      fields: [],
    });
  });
});

describe("the sentences", () => {
  test("a program replaces any of them, group by group", () => {
    const texts = mergeDynamicFormTexts({
      templates: { codeRequired: "Kod?" },
    });
    expect(texts.templates.codeRequired).toBe("Kod?");
    expect(texts.templates.nameRequired).toBe(
      DYNAMIC_FORM_TEXTS.templates.nameRequired
    );
    expect(mergeDynamicFormTexts()).toEqual(DYNAMIC_FORM_TEXTS);
    expect(texts).not.toBe(DYNAMIC_FORM_TEXTS);
  });

  test("hold nothing about sealing or encryption", () => {
    const all = JSON.stringify(DYNAMIC_FORM_TEXTS);
    expect(all).not.toMatch(/[Mm]ühür|şifre/);
  });

  test("fillText fills the marks it has values for and keeps the others", () => {
    expect(fillText("{a} ve {b}", { a: 1 })).toBe("1 ve {b}");
    expect(fillText("Düz")).toBe("Düz");
  });

  test("formatNumber writes a Qty4 with a comma", () => {
    expect(formatNumber(125_000)).toBe("12,5");
    expect(formatNumber(-2_500)).toBe("-0,25");
    expect(formatNumber(0)).toBe("0");
  });
});
