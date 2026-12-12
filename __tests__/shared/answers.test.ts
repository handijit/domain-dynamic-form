import { describe, expect, test } from "vitest";

import type { Answer, Field } from "../../lib/index";
import {
  answerNormal,
  checkAnswer,
  checkFields,
  compareAnswers,
  DYNAMIC_FORM_TEXTS,
  isAnswered,
  normalAnswers,
  normalValue,
  sameValue,
  validateAnswers,
} from "../../lib/index";
import { sampleFields } from "../../lib/testing";
import { SIGNATURE } from "../support/db";

const { fields } = checkFields(sampleFields());
const byCode = (code: string): Field =>
  fields.find((field) => field.code === code)!;
const T = DYNAMIC_FORM_TEXTS.answers;

const read = (code: string, raw: unknown) => checkAnswer(byCode(code), raw);
const refused = (code: string, raw: unknown): string => {
  const result = read(code, raw);
  if (result.ok) throw new Error(`accepted ${JSON.stringify(raw)}`);
  return result.message;
};
const kept = (code: string, raw: unknown): unknown => {
  const result = read(code, raw);
  if (!result.ok) throw new Error(result.message);
  return result.value;
};

const multiple = checkFields([
  {
    kind: "choice",
    code: "damage",
    label: "Hasar",
    multiple: true,
    options: [
      { code: "none", label: "Yok", normal: true },
      { code: "scratch", label: "Çizik" },
      { code: "dent", label: "Göçük" },
    ],
  },
  {
    kind: "choice",
    code: "colour",
    label: "Renk",
    options: [
      { code: "red", label: "Kırmızı" },
      { code: "blue", label: "Mavi" },
    ],
  },
  {
    kind: "scale",
    code: "score",
    label: "Puan",
    min: 0,
    max: 100,
    normalFrom: 50,
  },
  { kind: "yes_no", code: "free", label: "Serbest" },
  {
    kind: "choice",
    code: "two_normal",
    label: "İki normal",
    options: [
      { code: "a", label: "A", normal: true },
      { code: "b", label: "B", normal: true },
    ],
  },
]).fields;
const extra = (code: string): Field =>
  multiple.find((field) => field.code === code)!;

describe("checkAnswer", () => {
  test("clears on null, undefined, an empty text and an empty list", () => {
    expect(kept("odometer", null)).toBeNull();
    expect(kept("odometer", undefined)).toBeNull();
    expect(kept("complaint", "   ")).toBeNull();
    expect(kept("photos", [])).toBeNull();
    expect(kept("tyres", [])).toBeNull();
    expect(checkAnswer(extra("damage"), [])).toEqual({ ok: true, value: null });
  });

  test("reads a yes/no", () => {
    expect(kept("brake_noise", true)).toBe(true);
    expect(refused("brake_noise", "evet")).toBe(
      "“Fren sesi var mı?” için evet ya da hayır seçin."
    );
  });

  test("reads a single and a multiple choice, in the options' order", () => {
    expect(kept("tyres", "worn")).toBe("worn");
    expect(refused("tyres", "bald")).toBe(
      "“Lastikler” için listedeki seçeneklerden birini seçin."
    );
    expect(refused("tyres", ["ok", "worn"])).toBe(
      "“Lastikler” için yalnız bir seçenek seçilebilir."
    );
    expect(checkAnswer(extra("damage"), ["dent", "scratch"])).toEqual({
      ok: true,
      value: ["scratch", "dent"],
    });
    expect(checkAnswer(extra("damage"), "dent")).toMatchObject({ ok: false });
    expect(checkAnswer(extra("damage"), ["dent", "x"])).toMatchObject({
      ok: false,
    });
    expect(checkAnswer(extra("damage"), ["dent", "dent"])).toEqual({
      ok: false,
      message: "“Hasar” için bir seçenek bir kez seçilir.",
    });
  });

  test("reads a number within its limits and decimals", () => {
    expect(kept("odometer", 1_234_560_000)).toBe(1_234_560_000);
    expect(refused("odometer", "12")).toBe("“Kilometre” için bir sayı yazın.");
    expect(refused("odometer", 1.5)).toBe("“Kilometre” için bir sayı yazın.");
    expect(refused("odometer", 15_000)).toBe(
      "“Kilometre” en çok 0 ondalık hane alır."
    );
    expect(refused("odometer", -10_000)).toBe("“Kilometre” en az 0 olabilir.");
    const capped = checkFields([
      { kind: "number", code: "n", label: "N", decimals: 1, max: 125_000 },
    ]).fields[0]!;
    expect(checkAnswer(capped, 126_000)).toEqual({
      ok: false,
      message: "“N” en çok 12,5 olabilir.",
    });
  });

  test("keeps a measurement outside its band (out of normal), refuses one outside its limits", () => {
    expect(kept("tyre_pressure", 31_000)).toBe(31_000);
    expect(refused("tyre_pressure", 21_500)).toBe(
      "“Lastik basıncı” en çok 1 ondalık hane alır."
    );
  });

  test("reads a scale", () => {
    expect(kept("fuel", 2)).toBe(2);
    expect(refused("fuel", 5)).toBe(
      "“Yakıt seviyesi” için 0 ile 4 arasında bir tam sayı seçin."
    );
    expect(refused("fuel", -1)).toBeDefined();
    expect(refused("fuel", 1.5)).toBeDefined();
  });

  test("reads a text, trimmed and within its length", () => {
    expect(kept("complaint", "  Rölantide titreme  ")).toBe(
      "Rölantide titreme"
    );
    expect(refused("complaint", 3)).toBe("“Şikâyet” için metin yazın.");
    expect(refused("complaint", "x".repeat(1001))).toBe(
      "“Şikâyet” en çok 1000 karakter olabilir."
    );
  });

  test("reads photos: distinct references, at most the field's count", () => {
    expect(kept("photos", [" a ", "b"])).toEqual(["a", "b"]);
    const sentence = T.photos
      .replace("{label}", "Fotoğraflar")
      .replace("{max}", "128");
    expect(refused("photos", "a")).toBe(sentence);
    expect(refused("photos", ["a", "a"])).toBe(sentence);
    expect(refused("photos", ["a", 1])).toBe(sentence);
    expect(refused("photos", [""])).toBe(sentence);
    expect(refused("photos", ["x".repeat(129)])).toBe(sentence);
    expect(refused("photos", ["a", "b", "c", "d", "e"])).toBe(
      "“Fotoğraflar” için en çok 4 fotoğraf eklenebilir."
    );
  });

  test("reads a signature", () => {
    expect(
      kept("signature", { ...SIGNATURE, signer: " Ayşe Yılmaz " })
    ).toEqual(SIGNATURE);
    const sentence =
      "“Müşteri imzası” için imzanın görüntüsü, imzalayanın adı ve imza anı gerekir.";
    expect(refused("signature", "sig")).toBe(sentence);
    expect(refused("signature", { ...SIGNATURE, ref: " " })).toBe(sentence);
    expect(refused("signature", { ...SIGNATURE, ref: 1 })).toBe(sentence);
    expect(refused("signature", { ...SIGNATURE, ref: "x".repeat(129) })).toBe(
      sentence
    );
    expect(refused("signature", { ...SIGNATURE, signer: "" })).toBe(sentence);
    expect(refused("signature", { ...SIGNATURE, signer: null })).toBe(sentence);
    expect(
      refused("signature", { ...SIGNATURE, signer: "x".repeat(201) })
    ).toBe(sentence);
    expect(refused("signature", { ...SIGNATURE, signedAt: "2026-11-13" })).toBe(
      sentence
    );
  });
});

describe("answerNormal", () => {
  test("answers by field type", () => {
    expect(answerNormal(byCode("brake_noise"), false)).toBe(true);
    expect(answerNormal(byCode("brake_noise"), true)).toBe(false);
    expect(answerNormal(extra("free"), true)).toBeNull();
    expect(answerNormal(byCode("tyres"), "ok")).toBe(true);
    expect(answerNormal(byCode("tyres"), "flat")).toBe(false);
    expect(answerNormal(extra("colour"), "red")).toBeNull();
    expect(answerNormal(extra("damage"), ["none"])).toBe(true);
    expect(answerNormal(extra("damage"), ["none", "dent"])).toBe(false);
    expect(answerNormal(byCode("tyre_pressure"), 20_000)).toBe(true);
    expect(answerNormal(byCode("tyre_pressure"), 26_000)).toBe(true);
    expect(answerNormal(byCode("tyre_pressure"), 19_000)).toBe(false);
    expect(answerNormal(byCode("tyre_pressure"), 27_000)).toBe(false);
    const open = checkFields([
      { kind: "measurement", code: "m", label: "M", upper: 10_000 },
      { kind: "measurement", code: "n", label: "N", lower: 10_000 },
    ]).fields;
    expect(answerNormal(open[0]!, -50_000)).toBe(true);
    expect(answerNormal(open[1]!, 990_000)).toBe(true);
    expect(answerNormal(extra("score"), 50)).toBe(true);
    expect(answerNormal(extra("score"), 49)).toBe(false);
    expect(answerNormal(byCode("fuel"), 0)).toBeNull();
    expect(answerNormal(byCode("odometer"), 10_000)).toBeNull();
    expect(answerNormal(byCode("complaint"), "x")).toBeNull();
  });
});

describe("normalValue and normalAnswers", () => {
  test("give the one normal answer of a yes/no and of a single choice", () => {
    expect(normalValue(byCode("brake_noise"))).toBe(false);
    expect(normalValue(extra("free"))).toBeUndefined();
    expect(normalValue(byCode("tyres"))).toBe("ok");
    expect(normalValue(extra("two_normal"))).toBeUndefined();
    expect(normalValue(extra("damage"))).toBeUndefined();
    expect(normalValue(byCode("tyre_pressure"))).toBeUndefined();
    expect(normalAnswers(fields)).toEqual({ brake_noise: false, tyres: "ok" });
  });
});

describe("validateAnswers", () => {
  test("names every required field left empty, in order", () => {
    const result = validateAnswers(fields, {
      odometer: 10_000,
      complaint: "x",
    });
    expect(result.ok).toBe(false);
    expect(result.missing).toEqual([
      { code: "brake_noise", label: "Fren sesi var mı?" },
      { code: "signature", label: "Müşteri imzası" },
    ]);
    expect(result.issues).toEqual([
      {
        field: "answers.brake_noise",
        message: "“Fren sesi var mı?” doldurulmadan form tamamlanamaz.",
      },
      {
        field: "answers.signature",
        message: "“Müşteri imzası” doldurulmadan form tamamlanamaz.",
      },
    ]);
  });

  test("takes values or stored answers; false is an answer, an empty text is not", () => {
    const answer = (fieldCode: string, value: Answer["value"]): Answer => ({
      fieldCode,
      kind: byCode(fieldCode).kind,
      value,
      normal: null,
      note: "",
    });
    expect(
      validateAnswers(fields, {
        brake_noise: answer("brake_noise", false),
        odometer: answer("odometer", 0),
        signature: SIGNATURE,
      })
    ).toEqual({ ok: true, missing: [], issues: [] });
    expect(
      validateAnswers(fields, {
        brake_noise: false,
        odometer: 0,
        signature: null,
      }).missing
    ).toEqual([{ code: "signature", label: "Müşteri imzası" }]);
    expect(isAnswered("  ")).toBe(false);
    expect(isAnswered([])).toBe(false);
    expect(isAnswered(null)).toBe(false);
    expect(isAnswered(0)).toBe(true);
  });
});

describe("compareAnswers", () => {
  const answer = (
    fieldCode: string,
    value: Answer["value"],
    kind = byCode(fieldCode).kind
  ): Answer => ({ fieldCode, kind, value, normal: null, note: "" });

  test("puts each field beside the previous answer, with the change of a number", () => {
    const rows = compareAnswers(
      fields,
      {
        odometer: answer("odometer", 1_250_000_000),
        fuel: answer("fuel", 1),
        brake_noise: answer("brake_noise", true),
        photos: answer("photos", ["a", "b"]),
        signature: answer("signature", SIGNATURE),
        tyres: answer("tyres", "ok"),
      },
      {
        odometer: answer("odometer", 1_200_000_000),
        fuel: answer("fuel", 3),
        brake_noise: answer("brake_noise", true),
        photos: answer("photos", ["a"]),
        signature: answer("signature", { ...SIGNATURE, signer: "Ali" }),
        complaint: answer("complaint", "eski"),
        tyres: answer("tyres", "worn", "text"),
      }
    );
    const of = (code: string) => rows.find((row) => row.code === code)!;
    expect(of("odometer")).toMatchObject({
      changed: true,
      comparable: true,
      delta: 50_000_000,
    });
    expect(of("fuel").delta).toBe(-2);
    expect(of("brake_noise")).toMatchObject({ changed: false, delta: null });
    expect(of("photos").changed).toBe(true);
    expect(of("signature").changed).toBe(true);
    expect(of("complaint")).toMatchObject({ changed: true, current: null });
    expect(of("tyres")).toMatchObject({
      comparable: false,
      changed: false,
      delta: null,
    });
    expect(of("tyre_pressure")).toMatchObject({
      changed: false,
      current: null,
      previous: null,
    });
  });

  test("without a previous response, every answered field is a change", () => {
    const rows = compareAnswers(fields, { fuel: answer("fuel", 1) }, null);
    expect(rows.find((row) => row.code === "fuel")).toMatchObject({
      changed: true,
      previous: null,
      delta: null,
    });
  });

  test("gives no change for two numbers too far apart to subtract exactly", () => {
    const rows = compareAnswers(
      fields,
      { odometer: answer("odometer", Number.MAX_SAFE_INTEGER) },
      { odometer: answer("odometer", -Number.MAX_SAFE_INTEGER) }
    );
    expect(rows.find((row) => row.code === "odometer")).toMatchObject({
      changed: true,
      delta: null,
    });
  });
});

describe("sameValue", () => {
  test("compares lists, signatures and plain values", () => {
    expect(sameValue(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameValue(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameValue(["a"], "a")).toBe(false);
    expect(sameValue(SIGNATURE, { ...SIGNATURE })).toBe(true);
    expect(sameValue(SIGNATURE, { ...SIGNATURE, ref: "x" })).toBe(false);
    expect(sameValue(SIGNATURE, "sig-1")).toBe(false);
    expect(sameValue(1, 1)).toBe(true);
    expect(sameValue(true, false)).toBe(false);
  });
});
