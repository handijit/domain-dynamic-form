import { describe, expect, test } from "vitest";

import {
  answerNormal,
  answerText,
  checkAnswer,
  checkFields,
  compareAnswers,
  DYNAMIC_FORM_TEXTS,
  isAnswered,
  LIMITS,
  normalValue,
  prefillAnswers,
  printAnswers,
  sameValue,
  validateAnswers,
} from "../../lib/index";
import type {
  Answer,
  AnswerValue,
  Field,
  FieldInput,
  TableField,
  TableRow,
} from "../../lib/index";
import { sampleFields, sampleTable } from "../../lib/testing";
import { q, SIGNATURE } from "../support/db";

const F = DYNAMIC_FORM_TEXTS.fields;

const read = (...inputs: unknown[]): Field[] => {
  const { fields, issues } = checkFields(inputs);
  expect(issues).toEqual([]);
  return fields;
};
const table = (overrides: Record<string, unknown> = {}): TableField =>
  read({ ...sampleTable(), ...overrides })[0] as TableField;
const issuesOf = (overrides: Record<string, unknown>) =>
  checkFields([{ ...sampleTable(), ...overrides }]).issues;
const answer = (field: Field, value: AnswerValue): Answer => ({
  fieldCode: field.code,
  kind: field.kind,
  value,
  normal: null,
  note: "",
});
const row = (
  tone: string | null,
  gram: number | null,
  mixed: boolean | null = null
): TableRow => ({ tone, gram: gram === null ? null : q(gram), mixed });

/** A tyre table: columns with a normal of each kind, and a multiple choice. */
const tyres = (): FieldInput => ({
  kind: "table",
  code: "wheels",
  label: "Lastikler",
  columns: [
    {
      kind: "choice",
      code: "place",
      label: "Yer",
      options: [
        { code: "front", label: "Ön" },
        { code: "rear", label: "Arka" },
      ],
    },
    {
      kind: "measurement",
      code: "tread",
      label: "Diş",
      unit: "mm",
      decimals: 1,
      lower: q(16_000),
    },
    { kind: "scale", code: "wear", label: "Aşınma", min: 0, max: 5 },
    {
      kind: "choice",
      code: "marks",
      label: "İz",
      multiple: true,
      options: [
        { code: "cut", label: "Kesik" },
        { code: "nail", label: "Çivi" },
      ],
    },
  ],
});

describe("a table field's definition", () => {
  test("is read with its defaults, its columns without a section", () => {
    const field = table({
      maxRows: undefined,
      columns: [{ kind: "text", code: "tone", label: " Ton ", section: "X" }],
    });
    expect(field).toEqual({
      kind: "table",
      code: "tones",
      label: "Tonlar",
      section: "",
      help: "",
      required: false,
      maxRows: LIMITS.rowsDefault,
      columns: [
        {
          kind: "text",
          code: "tone",
          label: "Ton",
          section: "",
          help: "",
          required: false,
          multiline: false,
          maxLength: LIMITS.textDefault,
        },
      ],
    });
  });

  test("names each issue of a column under its own path", () => {
    expect(issuesOf({ columns: [] })).toEqual([
      { field: "fields.0.columns", message: F.columnsRequired },
    ]);
    expect(issuesOf({ columns: "x" })[0]?.message).toBe(F.columnsRequired);
    expect(
      issuesOf({
        columns: Array.from({ length: LIMITS.columns + 1 }, (_, index) => ({
          kind: "text",
          code: `c${String(index)}`,
          label: "C",
        })),
      })
    ).toEqual([
      {
        field: "fields.0.columns",
        message: "Bir tabloda en çok 20 sütun olabilir.",
      },
    ]);
    expect(
      issuesOf({
        columns: [
          { kind: "text", code: "a", label: "A" },
          { kind: "text", code: "a", label: "" },
          { kind: "photo", code: "b", label: "B" },
          { kind: "table", code: "c", label: "C", columns: [] },
          null,
        ],
      })
    ).toEqual([
      { field: "fields.0.columns.1.label", message: F.labelRequired },
      {
        field: "fields.0.columns.1.code",
        message:
          "“a” kodu bu tabloda birden çok sütunda var. Her sütuna ayrı kod verin.",
      },
      { field: "fields.0.columns.2.kind", message: F.columnKindInvalid },
      { field: "fields.0.columns.3.kind", message: F.columnKindInvalid },
      { field: "fields.0.columns.4", message: F.invalid },
    ]);
    for (const maxRows of [0, LIMITS.rows + 1, 1.5])
      expect(issuesOf({ maxRows })).toEqual([
        {
          field: "fields.0.maxRows",
          message: "Satır sayısı 1 ile 200 arasında bir tam sayı olmalı.",
        },
      ]);
  });
});

describe("a table answer", () => {
  test("keeps every column of a filled row, trims it and drops a blank row", () => {
    expect(
      checkAnswer(table(), [
        { tone: " 7.1 ", gram: q(300_000) },
        { tone: "  ", gram: null },
        {},
        { mixed: false },
      ])
    ).toEqual({
      ok: true,
      value: [row("7.1", 300_000), row(null, null, false)],
    });
  });

  test("is cleared by null, an empty list and blank rows only", () => {
    for (const raw of [null, undefined, [], [{}, { tone: "" }]])
      expect(checkAnswer(table(), raw)).toEqual({ ok: true, value: null });
  });

  test("names each refused cell by its row and column", () => {
    expect(
      checkAnswer(table(), [
        row("7.1", 300_000),
        { tone: 5, gram: 1, shade: "x" },
      ])
    ).toEqual({
      ok: false,
      message: "2. satır: “shade” bu tabloda bir sütun değil.",
      issues: [
        {
          field: "1.shade",
          message: "2. satır: “shade” bu tabloda bir sütun değil.",
        },
        { field: "1.tone", message: "2. satır: “Ton no” için metin yazın." },
        {
          field: "1.gram",
          message: "2. satır: “Gram” en çok 1 ondalık hane alır.",
        },
      ],
    });
  });

  test("is refused when it is no list of rows or too long", () => {
    for (const raw of ["x", 5, {}, ["x"], [null], [[]]])
      expect(checkAnswer(table(), raw)).toEqual({
        ok: false,
        message: "“Tonlar” satırlardan oluşan bir liste olmalı.",
      });
    expect(
      checkAnswer(table({ maxRows: 1 }), [
        row("7.1", 1000),
        {},
        row("8.1", 1000),
      ])
    ).toEqual({
      ok: false,
      message: "“Tonlar” için en çok 1 satır girilebilir.",
    });
  });

  test("counts as answered with a filled cell, and has no normal of its own to fill", () => {
    expect(isAnswered([row(null, null)])).toBe(false);
    expect(isAnswered([row(null, null), row(null, 0)])).toBe(true);
    expect(isAnswered([row(null, null, false)])).toBe(true);
    expect(isAnswered([{ tone: undefined } as unknown as TableRow])).toBe(
      false
    );
    expect(normalValue(table())).toBeUndefined();
  });

  test("is out of normal when a cell is, and says nothing without a normal", () => {
    const [field] = read(tyres()) as [Field];
    expect(answerNormal(field, [{ place: "front", tread: q(20_000) }])).toBe(
      true
    );
    expect(
      answerNormal(field, [
        { place: "front", tread: q(20_000) },
        { place: "rear", tread: q(10_000) },
      ])
    ).toBe(false);
    expect(answerNormal(field, [{ place: "front", tread: null }])).toBeNull();
    expect(answerNormal(table(), [row("7.1", 1000)])).toBeNull();
  });

  test("is the same with the same cells, an absent column read as empty", () => {
    const one = [row("7.1", 300_000)];
    expect(sameValue(one, [{ tone: "7.1", gram: q(300_000) }])).toBe(true);
    expect(sameValue([{ tone: "7.1" }], one)).toBe(false);
    expect(sameValue(one, [row("7.1", 310_000)])).toBe(false);
    expect(sameValue(one, [...one, ...one])).toBe(false);
    expect(sameValue(one, ["7.1"])).toBe(false);
    expect(
      sameValue([{ marks: ["cut", "nail"] }], [{ marks: ["cut", "nail"] }])
    ).toBe(true);
    expect(sameValue([{ marks: ["cut"] }], [{ marks: ["nail"] }])).toBe(false);
  });
});

describe("validateAnswers with a table", () => {
  test("asks for a required table, and for each row's required columns in any table", () => {
    expect(validateAnswers([table({ required: true })], {})).toEqual({
      ok: false,
      missing: [{ code: "tones", label: "Tonlar" }],
      issues: [
        {
          field: "answers.tones",
          message: "“Tonlar” doldurulmadan form tamamlanamaz.",
        },
      ],
    });
    expect(validateAnswers([table()], {}).ok).toBe(true);
    expect(validateAnswers([table()], { tones: [{}, {}] }).ok).toBe(true);
    // A screen's rows before saving: a blank row is dropped by the save, so nothing is asked.
    expect(
      validateAnswers([table()], {
        tones: [row("7.1", 1000), {}, { tone: "8.1" }, { gram: q(1000) }],
      })
    ).toEqual({
      ok: false,
      missing: [{ code: "tones", label: "Tonlar" }],
      issues: [
        {
          field: "answers.tones.2.gram",
          message: "3. satır: “Gram” doldurulmadan form tamamlanamaz.",
        },
        {
          field: "answers.tones.3.tone",
          message: "4. satır: “Ton no” doldurulmadan form tamamlanamaz.",
        },
      ],
    });
  });
});

describe("compareAnswers with a table", () => {
  const compare = (
    field: Field,
    now: readonly TableRow[] | null,
    before: readonly TableRow[] | null,
    previousFields?: Field[]
  ) =>
    compareAnswers(
      [field],
      now === null ? {} : { [field.code]: answer(field, now) },
      before === null ? {} : { [field.code]: answer(field, before) },
      previousFields
    )[0]!;

  test("pairs the rows by the first column and says what each one's cells did", () => {
    const result = compare(
      table(),
      [row("8.3", 200_000), row("7.1", 400_000), row("9.0", 100_000)],
      [row("7.1", 300_000), row("6.0", 50_000), row("8.3", 200_000)]
    );
    expect(result).toMatchObject({
      comparable: true,
      changed: true,
      delta: null,
    });
    expect(
      result.rows?.map(({ change, current, previous }) => [
        change,
        current?.tone ?? null,
        previous?.tone ?? null,
      ])
    ).toEqual([
      ["same", "8.3", "8.3"],
      ["changed", "7.1", "7.1"],
      ["added", "9.0", null],
      ["removed", null, "6.0"],
    ]);
    expect(result.rows?.[1]?.cells).toEqual([
      {
        code: "tone",
        label: "Ton no",
        kind: "text",
        current: "7.1",
        previous: "7.1",
        comparable: true,
        changed: false,
        delta: null,
      },
      {
        code: "gram",
        label: "Gram",
        kind: "number",
        current: 400_000,
        previous: 300_000,
        comparable: true,
        changed: true,
        delta: 100_000,
      },
      {
        code: "mixed",
        label: "Karıştırıldı",
        kind: "yes_no",
        current: null,
        previous: null,
        comparable: true,
        changed: false,
        delta: null,
      },
    ]);
  });

  test("pairs the nth row of a repeated name with the nth", () => {
    const rows = compare(
      table(),
      [row("7.1", 100_000), row("7.1", 250_000)],
      [row("7.1", 100_000), row("7.1", 200_000)]
    ).rows;
    expect(rows?.map(({ change }) => change)).toEqual(["same", "changed"]);
    expect(rows?.[1]?.cells[1]?.delta).toBe(50_000);
  });

  test("pairs a row without a name with another one, an absent cell read as empty", () => {
    const rows = compare(
      table(),
      [row(null, 100_000)],
      [{ gram: q(100_000) }]
    ).rows;
    expect(rows?.map(({ change }) => change)).toEqual(["same"]);
  });

  test("names every row added or removed beside no answer, and no rows for another field", () => {
    const rows = [row("7.1", 100_000)];
    expect(compare(table(), rows, null).rows?.[0]?.change).toBe("added");
    expect(compare(table(), null, rows).rows?.[0]?.change).toBe("removed");
    expect(compare(table(), null, null)).toMatchObject({
      changed: false,
      rows: [],
    });
    const field = table();
    expect(
      compareAnswers(
        [field],
        { tones: answer(field, rows) },
        { tones: { ...answer(field, "7.1"), kind: "text" } }
      )[0]
    ).toMatchObject({ comparable: false, changed: false, rows: null });
  });

  test("does not compare a column whose type changed since the earlier revision", () => {
    const now = read({
      ...sampleTable(),
      columns: [
        { kind: "text", code: "tone", label: "Ton no" },
        { kind: "scale", code: "gram", label: "Gram", min: 0, max: 100 },
      ],
    })[0]!;
    const rows = [{ tone: "7.1", gram: 30 }];
    const before = [row("7.1", 300_000)];
    expect(compare(now, rows, before, [table()]).rows?.[0]).toMatchObject({
      change: "same",
      cells: [
        { code: "tone", comparable: true },
        { code: "gram", comparable: false, changed: false, delta: null },
      ],
    });
    // Without the earlier revision, or when the field was no table there, a column is taken as is.
    const [text] = read({ kind: "text", code: "tones", label: "T" });
    for (const earlier of [undefined, [text!]])
      expect(
        compare(now, rows, before, earlier).rows?.[0]?.cells[1]?.comparable
      ).toBe(true);
  });
});

describe("prefillAnswers", () => {
  test("carries each answer that still fits, never a photo or a signature", () => {
    const fields = read(...sampleFields(), sampleTable());
    const values: Record<string, AnswerValue> = {
      brake_noise: true,
      tyres: "worn",
      odometer: q(10_000),
      complaint: "Ses",
      photos: ["f-1"],
      signature: SIGNATURE,
      tones: [row("7.1", 300_000)],
    };
    const previous = Object.fromEntries(
      fields
        .filter((field) => field.code in values)
        .map((field) => [field.code, answer(field, values[field.code]!)])
    );
    const { photos, signature, ...carried } = values;
    expect([photos, signature]).toEqual([["f-1"], SIGNATURE]);
    expect(prefillAnswers(fields, previous)).toEqual({
      answers: carried,
      skipped: ["photos", "signature"],
    });
    expect(prefillAnswers(fields, previous, fields).answers).toEqual(carried);
    expect(prefillAnswers(fields, {})).toEqual({ answers: {}, skipped: [] });
  });

  test("skips an answer whose field has another type or no longer takes the value", () => {
    const [km, note] = read(
      { kind: "number", code: "km", label: "Km", max: q(10_000) },
      { kind: "text", code: "note", label: "Not" }
    ) as [Field, Field];
    expect(
      prefillAnswers([km, note], {
        km: answer(km, q(20_000)),
        note: { ...answer(note, 5), kind: "scale" },
        gone: answer(note, "x"),
      })
    ).toEqual({ answers: {}, skipped: ["km", "note"] });
  });

  test("carries a table's cells one by one and names a table it could not carry whole", () => {
    const now = table({
      columns: [
        { kind: "text", code: "tone", label: "Ton no", maxLength: 3 },
        { kind: "scale", code: "gram", label: "Gram", min: 0, max: 1000 },
      ],
    });
    const before = table();
    const rows = [
      row("7.1", 300_000),
      row("10.21", 300_000, true),
      row("8.1", null),
    ];
    expect(
      prefillAnswers([now], { tones: answer(before, rows) }, [before])
    ).toEqual({
      answers: {
        tones: [
          { tone: "7.1", gram: null },
          { tone: "8.1", gram: null },
        ],
      },
      skipped: ["tones"],
    });
    // Too many rows for the table now: nothing of it is carried, so no row is lost unseen.
    expect(
      prefillAnswers([table({ maxRows: 1 })], {
        tones: answer(before, [rows[0]!, rows[2]!]),
      })
    ).toEqual({ answers: {}, skipped: ["tones"] });
    // No cell left to carry.
    expect(
      prefillAnswers([now], { tones: answer(before, [row(null, 1000)]) }, [
        before,
      ])
    ).toEqual({ answers: {}, skipped: ["tones"] });
  });
});

describe("printAnswers", () => {
  test("writes each answer in words, a dash for an empty one, no photo or signature", () => {
    const fields = read(...sampleFields(), sampleTable(), tyres());
    const printed = printAnswers(fields, {
      brake_noise: false,
      tyres: "worn",
      wheels: [
        {
          place: "front",
          tread: q(15_000),
          wear: 2,
          marks: ["cut", "nail"],
        },
      ],
      odometer: answer(fields[2]!, q(1_250_000_000)),
      tyre_pressure: q(25_000),
      fuel: 3,
      complaint: "Ses var",
      tones: [row("7.1", 300_000, true), row("8.3", null)],
    }).map(({ code, value }) => [code, value]);
    expect(printed).toEqual([
      ["brake_noise", "Hayır"],
      ["tyres", "Aşınmış"],
      ["odometer", "125000 km"],
      ["tyre_pressure", "2,5 bar"],
      ["fuel", "3"],
      ["complaint", "Ses var"],
      ["tones", "7.1, 30 g, Evet; 8.3"],
      ["wheels", "Ön, 1,5 mm, 2, Kesik, Çivi"],
    ]);
  });

  test("gives a table its columns and a text per cell, none on an empty form", () => {
    const columns = [
      { code: "tone", label: "Ton no", isNumeric: false },
      { code: "gram", label: "Gram", isNumeric: true },
      { code: "mixed", label: "Karıştırıldı", isNumeric: false },
    ];
    expect(
      printAnswers([table({ section: "Boya" })], {
        tones: [row("7.1", 300_000), { tone: "8.3" }],
      })
    ).toEqual([
      {
        code: "tones",
        label: "Tonlar",
        section: "Boya",
        value: "7.1, 30 g; 8.3",
        table: {
          columns,
          rows: [
            ["7.1", "30 g", ""],
            ["8.3", "", ""],
          ],
        },
      },
    ]);
    const [empty] = printAnswers([table()], {});
    expect(empty).toMatchObject({ value: "–", table: { columns, rows: [] } });
    expect(
      printAnswers(read({ kind: "text", code: "a", label: "A" }), {})[0]
    ).toMatchObject({ value: "–", table: null });
  });

  test("answerText names a signer, an option gone from the list by its code, no photo", () => {
    const [choice, photo, signature, plain] = read(
      {
        kind: "choice",
        code: "c",
        label: "C",
        options: [
          { code: "a", label: "A" },
          { code: "b", label: "B" },
        ],
      },
      { kind: "photo", code: "p", label: "P" },
      { kind: "signature", code: "s", label: "S" },
      { kind: "number", code: "n", label: "N" }
    ) as [Field, Field, Field, Field];
    expect(answerText(choice, "a")).toBe("A");
    expect(answerText(choice, "gone")).toBe("gone");
    expect(answerText(photo, ["f-1"])).toBe("");
    expect(answerText(signature, SIGNATURE)).toBe("Ayşe Yılmaz");
    expect(answerText(plain, q(-2500))).toBe("-0,25");
  });
});
