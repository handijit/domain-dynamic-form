import { describe, expect, test } from "vitest";

import {
  checkFields,
  DYNAMIC_FORM_TEXTS,
  formatNumber,
  LIMITS,
} from "../../lib/index";
import { sampleFields } from "../../lib/testing";

const T = DYNAMIC_FORM_TEXTS.fields;

/** The issues of one field input, by part. */
const issuesOf = (field: unknown): Record<string, string> =>
  Object.fromEntries(
    checkFields([field]).issues.map((issue) => [
      issue.field.replace(/^fields\.0\.?/, ""),
      issue.message,
    ])
  );

describe("checkFields", () => {
  test("reads one field of each type with its defaults", () => {
    const { fields, issues } = checkFields(sampleFields());
    expect(issues).toEqual([]);
    expect(fields.map((field) => field.kind)).toEqual([
      "yes_no",
      "choice",
      "number",
      "measurement",
      "scale",
      "text",
      "photo",
      "signature",
    ]);
    expect(fields[1]).toEqual({
      kind: "choice",
      code: "tyres",
      label: "Lastikler",
      section: "Ön kontrol",
      help: "",
      required: false,
      multiple: false,
      options: [
        { code: "ok", label: "Uygun", normal: true },
        { code: "worn", label: "Aşınmış", normal: false },
        { code: "flat", label: "İnik", normal: false },
      ],
    });
    expect(fields[2]).toMatchObject({ decimals: 0, max: null, min: 0 });
    expect(fields[3]).toMatchObject({
      decimals: 1,
      lower: 20_000,
      upper: 26_000,
    });
    expect(fields[4]).toMatchObject({ normalFrom: null, minLabel: "Boş" });
    expect(fields[5]).toMatchObject({ multiline: true, maxLength: 1000 });
    expect(fields[6]).toMatchObject({ maxCount: 4 });
  });

  test("takes defaults for the optional parts", () => {
    const { fields, issues } = checkFields([
      { kind: "yes_no", code: "a", label: " A " },
      { kind: "text", code: "b", label: "B" },
      { kind: "photo", code: "c", label: "C" },
      { kind: "number", code: "d", label: "D" },
      { kind: "measurement", code: "e", label: "E", upper: 10_000 },
      { kind: "scale", code: "f", label: "F", min: 1, max: 5, normalFrom: 3 },
      {
        kind: "signature",
        code: "g",
        label: "G",
        section: null,
        help: undefined,
      },
    ]);
    expect(issues).toEqual([]);
    expect(fields[0]).toEqual({
      kind: "yes_no",
      code: "a",
      label: "A",
      section: "",
      help: "",
      required: false,
      normal: null,
    });
    expect(fields[1]).toMatchObject({ multiline: false, maxLength: 1000 });
    expect(fields[2]).toMatchObject({ maxCount: 10 });
    expect(fields[3]).toMatchObject({
      unit: "",
      decimals: 0,
      min: null,
      max: null,
    });
    expect(fields[4]).toMatchObject({ lower: null, upper: 10_000 });
    expect(fields[5]).toMatchObject({
      normalFrom: 3,
      minLabel: "",
      maxLabel: "",
    });
  });

  test("refuses an empty, missing or oversized list", () => {
    expect(checkFields([]).issues).toEqual([
      { field: "fields", message: DYNAMIC_FORM_TEXTS.templates.fieldsRequired },
    ]);
    expect(checkFields(undefined).issues[0]?.field).toBe("fields");
    const many = Array.from({ length: LIMITS.fields + 1 }, (_, index) => ({
      kind: "text",
      code: `f${String(index)}`,
      label: "x",
    }));
    expect(checkFields(many).issues[0]?.message).toBe(
      "Bir formda en çok 300 alan olabilir."
    );
  });

  test("refuses what is not a field, an unknown type, a bad or repeated code", () => {
    expect(checkFields([null]).issues).toEqual([
      { field: "fields.0", message: T.invalid },
    ]);
    expect(issuesOf({ kind: "date", code: "a", label: "A" })).toEqual({
      kind: T.kindInvalid,
    });
    expect(
      issuesOf({ kind: "text", code: "Kilometre", label: "A" }).code
    ).toMatch(/^Alan kodu küçük harfle/);
    expect(issuesOf({ kind: "text", code: 7, label: "A" }).code).toBeDefined();
    const repeated = checkFields([
      { kind: "text", code: "a", label: "A" },
      { kind: "text", code: "a", label: "B" },
    ]);
    expect(repeated.issues).toEqual([
      {
        field: "fields.1.code",
        message:
          "“a” kodu bu formda birden çok alanda var. Her alana ayrı kod verin.",
      },
    ]);
  });

  test("checks the common parts: label, section, help, required", () => {
    expect(issuesOf({ kind: "text", code: "a", label: "  " })).toEqual({
      label: T.labelRequired,
    });
    expect(issuesOf({ kind: "text", code: "a" })).toEqual({
      label: T.labelRequired,
    });
    expect(issuesOf({ kind: "text", code: "a", label: 5 })).toEqual({
      label: DYNAMIC_FORM_TEXTS.common.invalid,
    });
    expect(
      issuesOf({ kind: "text", code: "a", label: "x".repeat(201) })
    ).toEqual({
      label: "Alan etiketi en çok 200 karakter olabilir.",
    });
    expect(
      issuesOf({
        kind: "text",
        code: "a",
        label: "A",
        section: "x".repeat(101),
        help: "x".repeat(501),
        required: "yes",
      })
    ).toEqual({
      section: "Bölüm adı en çok 100 karakter olabilir.",
      help: "Yardım metni en çok 500 karakter olabilir.",
      required: T.flagInvalid,
    });
  });

  test("checks a yes/no's normal", () => {
    expect(
      issuesOf({ kind: "yes_no", code: "a", label: "A", normal: "no" })
    ).toEqual({
      normal: T.flagInvalid,
    });
  });

  test("checks a choice's options", () => {
    const choice = (options: unknown, extra = {}) => ({
      kind: "choice",
      code: "a",
      label: "A",
      options,
      ...extra,
    });
    expect(issuesOf(choice([{ code: "x", label: "X" }]))).toEqual({
      options: T.optionsTooFew,
    });
    expect(issuesOf(choice("x"))).toEqual({ options: T.optionsTooFew });
    const many = Array.from({ length: LIMITS.options + 1 }, (_, index) => ({
      code: `o${String(index)}`,
      label: "x",
    }));
    expect(issuesOf(choice(many))).toEqual({
      options: "Bir seçim alanında en çok 100 seçenek olabilir.",
    });
    expect(
      issuesOf(
        choice(
          [
            null,
            { code: "Bad", label: "X" },
            { code: "x", label: "" },
            { code: "x", label: "Y", normal: 1 },
            { code: "z", label: "x".repeat(201) },
            { code: "w", label: 3 },
          ],
          { multiple: "yes" }
        )
      )
    ).toEqual({
      "options.0": T.invalid,
      "options.1.code": expect.stringMatching(/^Seçenek kodu/) as string,
      "options.2.label": T.optionLabelRequired,
      "options.3.code": "“x” seçeneği bu alanda birden çok kez var.",
      "options.3.normal": T.flagInvalid,
      "options.4.label": "Alan etiketi en çok 200 karakter olabilir.",
      "options.5.label": T.optionLabelRequired,
      multiple: T.flagInvalid,
    });
  });

  test("checks a number's decimals, unit and limits", () => {
    const number = (extra: object) => ({
      kind: "number",
      code: "a",
      label: "A",
      ...extra,
    });
    expect(issuesOf(number({ decimals: 5 }))).toEqual({
      decimals: "Ondalık hane sayısı 0 ile 4 arasında olmalı.",
    });
    expect(issuesOf(number({ decimals: 1.5 }))).toHaveProperty("decimals");
    expect(issuesOf(number({ unit: "x".repeat(33) }))).toEqual({
      unit: "Birim en çok 32 karakter olabilir.",
    });
    expect(issuesOf(number({ min: 1.5 }))).toEqual({ min: T.limitInvalid });
    expect(issuesOf(number({ min: "1" }))).toEqual({ min: T.limitInvalid });
    expect(issuesOf(number({ decimals: 2, max: 125 }))).toEqual({
      max: "Sınır en çok 2 ondalık hane alabilir.",
    });
    expect(issuesOf(number({ min: 20_000, max: 10_000 }))).toEqual({
      max: T.rangeReversed,
    });
    expect(issuesOf(number({ decimals: 4, min: 1, max: 1 }))).toEqual({});
  });

  test("checks a measurement's normal band", () => {
    const measurement = (extra: object) => ({
      kind: "measurement",
      code: "a",
      label: "A",
      ...extra,
    });
    expect(issuesOf(measurement({}))).toEqual({ lower: T.bandRequired });
    expect(issuesOf(measurement({ lower: 1.5 }))).toEqual({
      lower: T.limitInvalid,
    });
    expect(issuesOf(measurement({ lower: 30_000, upper: 20_000 }))).toEqual({
      upper: T.bandReversed,
    });
    expect(issuesOf(measurement({ lower: 10_000, min: 20_000 }))).toEqual({
      lower: T.bandOutside,
    });
    expect(issuesOf(measurement({ upper: 50_000, max: 40_000 }))).toEqual({
      lower: T.bandOutside,
    });
    expect(
      issuesOf(
        measurement({ lower: 20_000, upper: 30_000, min: 0, max: 90_000 })
      )
    ).toEqual({});
  });

  test("checks a scale's ends, normal and labels", () => {
    const scale = (extra: object) => ({
      kind: "scale",
      code: "a",
      label: "A",
      ...extra,
    });
    const invalid = { max: expect.stringMatching(/^Ölçeğin uçları/) as string };
    expect(issuesOf(scale({ min: 5, max: 1 }))).toEqual(invalid);
    expect(issuesOf(scale({ min: 1, max: 1 }))).toEqual(invalid);
    expect(issuesOf(scale({ min: 0.5, max: 2 }))).toEqual(invalid);
    expect(issuesOf(scale({ min: 0, max: 1001 }))).toEqual(invalid);
    expect(issuesOf(scale({ min: 2_000_000, max: 2_000_001 }))).toEqual(
      invalid
    );
    expect(issuesOf(scale({ min: -2_000_000, max: 0 }))).toEqual(invalid);
    expect(issuesOf(scale({}))).toEqual(invalid);
    expect(checkFields([scale({ min: 3, max: 1 })]).fields[0]).toMatchObject({
      min: 0,
      max: 1,
    });
    expect(issuesOf(scale({ min: 1, max: 5, normalFrom: 6 }))).toEqual({
      normalFrom: T.scaleNormalInvalid,
    });
    expect(issuesOf(scale({ min: 1, max: 5, normalFrom: 0 }))).toEqual({
      normalFrom: T.scaleNormalInvalid,
    });
    expect(issuesOf(scale({ min: 1, max: 5, normalFrom: 2.5 }))).toEqual({
      normalFrom: T.scaleNormalInvalid,
    });
    expect(
      issuesOf(scale({ min: 1, max: 5, minLabel: "x".repeat(101) }))
    ).toEqual({
      minLabel: "Ölçek ucunun adı en çok 100 karakter olabilir.",
    });
    expect(issuesOf(scale({ min: -5, max: 5, normalFrom: null }))).toEqual({});
  });

  test("checks a text's length and a photo field's count", () => {
    expect(
      issuesOf({ kind: "text", code: "a", label: "A", maxLength: 0 })
    ).toEqual({
      maxLength:
        "En uzun metin 1 ile 10000 karakter arasında bir tam sayı olmalı.",
    });
    expect(
      issuesOf({ kind: "text", code: "a", label: "A", multiline: 1 })
    ).toEqual({
      multiline: T.flagInvalid,
    });
    expect(
      issuesOf({ kind: "photo", code: "a", label: "A", maxCount: 21 })
    ).toEqual({
      maxCount: "Fotoğraf sayısı 1 ile 20 arasında bir tam sayı olmalı.",
    });
  });

  test("uses a program's sentences", () => {
    const texts = {
      ...DYNAMIC_FORM_TEXTS,
      templates: {
        ...DYNAMIC_FORM_TEXTS.templates,
        fieldsRequired: "Alan yok.",
      },
    };
    expect(checkFields([], texts).issues[0]?.message).toBe("Alan yok.");
  });
});

describe("formatNumber", () => {
  test("writes a Qty4 the Turkish way, without grouping", () => {
    expect(formatNumber(125_000)).toBe("12,5");
    expect(formatNumber(-2_500)).toBe("-0,25");
    expect(formatNumber(10_000_000)).toBe("1000");
  });
});
