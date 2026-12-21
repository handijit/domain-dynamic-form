import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, test, vi } from "vitest";

import { DynamicFormError } from "../../lib/index";
import type { Field, Signature } from "../../lib/index";
import {
  DynamicFormTextsProvider,
  FormFill,
  FormFillDialog,
  useFormFill,
} from "../../lib/react";
import type {
  FillPorts,
  FormFillDialogProps,
  FormFillOptions,
  FormFillState,
} from "../../lib/react";
import { sampleFields, sampleTable } from "../../lib/testing";
import { violationsInBothThemes } from "../support/dom";
import { answersOf, fieldsOf, past, q } from "../support/responses";

let form: FormFillState;
const Host = ({
  ports,
  isDisabled = false,
  ...options
}: FormFillOptions & { ports?: FillPorts; isDisabled?: boolean }) => {
  form = useFormFill(options);
  return (
    <main>
      <FormFill
        form={form}
        isDisabled={isDisabled}
        testId="fill"
        {...(ports === undefined ? {} : { ports })}
      />
    </main>
  );
};
const box = (name: string | RegExp) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const type = (name: string, value: string): void => {
  fireEvent.focus(box(name));
  fireEvent.change(box(name), { target: { value } });
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp): void => {
  fireEvent.click(button(name));
};
const check = (options?: { isComplete?: boolean }) => {
  let filled: ReturnType<FormFillState["check"]> = null;
  act(() => {
    filled = form.check(options);
  });
  return filled as Record<string, unknown> | null;
};
const range = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    code: `o${String(index)}`,
    label: `Seçenek ${String(index)}`,
  }));

const TONES = { ...sampleTable(), required: true };
const CARD = fieldsOf(
  { kind: "text", code: "brand", label: "Marka", required: true },
  TONES,
  {
    kind: "number",
    code: "wait",
    label: "Bekleme",
    unit: "dk",
    min: q(5),
    max: q(60),
  },
  { kind: "text", code: "note", label: "Not", multiline: true }
);
const LAST = past("r1", "2026-12-01", CARD, {
  brand: "Wella",
  tones: [
    { tone: "7.1", gram: q(30), mixed: true },
    { tone: "8.3", gram: q(15), mixed: null },
  ],
  wait: q(35),
  note: "Dipten",
});

describe("a form's fields", () => {
  test("fills every plain type by its control", async () => {
    const fields = fieldsOf(
      ...sampleFields().slice(0, 6),
      { kind: "choice", code: "city", label: "Şehir", options: range(9) },
      { kind: "choice", code: "part", label: "Parça", options: range(30) },
      {
        kind: "choice",
        code: "signs",
        label: "Belirtiler",
        multiple: true,
        options: range(3),
      },
      { kind: "choice", code: "hand", label: "El", options: range(5) },
      {
        kind: "scale",
        code: "pain",
        label: "Ağrı",
        min: -50,
        max: 50,
        normalFrom: 0,
        help: "Bugün",
      },
      { kind: "number", code: "ratio", label: "Oran", decimals: 2 }
    );
    render(<Host fields={fields} />);
    expect(screen.getByRole("heading", { name: "Ön kontrol" })).toBeDefined();
    expect(screen.getByText("0: Boş · 4: Dolu")).toBeDefined();
    expect(screen.getByText("Normal: 2 – 2,6 bar")).toBeDefined();
    expect(screen.getByText("Bugün · Normal: ≥ 0")).toBeDefined();
    expect(form.isDirty).toBe(false);

    const radio = (group: string, name: string): void => {
      fireEvent.click(
        within(screen.getByRole("radiogroup", { name: group })).getByRole(
          "radio",
          { name }
        )
      );
    };
    radio("Fren sesi var mı?", "Evet");
    radio("Lastikler", "Aşınmış");
    radio("Yakıt seviyesi", "3");
    type("Kilometre", "125000");
    type("Lastik basıncı", "1,8");
    type("Şikâyet", " Ses var ");
    type("Ağrı", "-3");
    type("Oran", "-0,25");
    fireEvent.click(screen.getByRole("combobox", { name: /Şehir/u }));
    fireEvent.click(screen.getByRole("option", { name: "Seçenek 8" }));
    fireEvent.click(screen.getByRole("combobox", { name: /Parça/u }));
    fireEvent.click(screen.getByRole("option", { name: "Seçenek 2" }));
    press("Seçenek 0");
    press("Seçenek 1");
    expect(form.isDirty).toBe(true);
    expect(await violationsInBothThemes()).toEqual([]);

    expect(check()).toEqual({
      brake_noise: true,
      tyres: "worn",
      odometer: q(125_000),
      tyre_pressure: q(1.8),
      fuel: 3,
      complaint: "Ses var",
      city: "o8",
      part: "o2",
      signs: ["o0", "o1"],
      hand: null,
      pain: -3,
      ratio: q(-0.25),
    });

    // Every answer can be taken back.
    radio("Fren sesi var mı?", "Hayır");
    expect(form.values["brake_noise"]).toBe(false);
    radio("Fren sesi var mı?", "Hayır");
    radio("Yakıt seviyesi", "3");
    fireEvent.click(screen.getByRole("combobox", { name: /Şehir/u }));
    fireEvent.click(screen.getByRole("option", { name: "–" }));
    press("Seçenek 0");
    press("Seçenek 1");
    expect(form.values).toMatchObject({
      brake_noise: null,
      fuel: null,
      city: null,
      signs: null,
    });
  });

  test("opens on the normal answers for a quick entry, or on the response edited", () => {
    const fields = fieldsOf(...sampleFields());
    const { unmount } = render(<Host fields={fields} start="normal" />);
    expect(form.values).toEqual({ brake_noise: false, tyres: "ok" });
    unmount();
    render(
      <Host
        fields={fields}
        start="normal"
        answers={answersOf(fields, { odometer: q(10) })}
      />
    );
    expect(form.values).toEqual({ odometer: q(10) });
    expect(box("Kilometre").value).toBe("10");
  });

  test("says each refusal under its own field and goes to the first", async () => {
    render(<Host fields={CARD} />);
    press("Satır ekle");
    type("Ton no, 1. satır", "7.1");
    press("Satır ekle");
    type("Bekleme", "90");
    fireEvent.blur(box("Bekleme"));
    expect(screen.getByRole("alert").textContent).toBe(
      "“Bekleme” en çok 60 olabilir."
    );
    expect(check()).toBeNull();
    // The blank second row went: a save drops it.
    expect(
      screen.queryByRole("textbox", { name: "Gram, 2. satır" })
    ).toBeNull();
    expect(form.errors).toEqual({
      brand: "Bu alanı doldurun.",
      "tones.0.gram": "Bu alanı doldurun.",
      wait: "“Bekleme” en çok 60 olabilir.",
    });
    expect(document.activeElement).toBe(box("Marka"));
    const gram = box("Gram, 1. satır");
    expect(
      document.getElementById(gram.getAttribute("aria-describedby") as string)
        ?.textContent
    ).toBe("Bu alanı doldurun.");
    expect(await violationsInBothThemes()).toEqual([]);

    // An edit clears its own error alone.
    type("Ton no, 1. satır", "7.2");
    expect(Object.keys(form.errors)).toContain("tones.0.gram");
    type("Gram, 1. satır", "30");
    type("Marka", "Wella");
    expect(Object.keys(form.errors)).toEqual(["wait"]);
    type("Bekleme", "35");
    fireEvent.blur(box("Bekleme"));
    expect(check()).toEqual({
      brand: "Wella",
      tones: [{ tone: "7.2", gram: q(30), mixed: null }],
      wait: q(35),
      note: null,
    });
  });

  test("a draft may leave required fields empty, never hold a wrong one", () => {
    render(<Host fields={CARD} />);
    expect(check({ isComplete: false })).toEqual({
      brand: null,
      tones: null,
      wait: null,
      note: null,
    });
    type("Bekleme", "2");
    expect(check({ isComplete: false })).toBeNull();
    expect(form.errors).toEqual({ wait: "“Bekleme” en az 5 olabilir." });
  });

  test("never saves a number box left with a text that is no number as empty", () => {
    render(
      <Host
        fields={fieldsOf(
          { kind: "number", code: "delta", label: "Fark" },
          {
            kind: "table",
            code: "lines",
            label: "Satırlar",
            columns: [{ kind: "number", code: "gap", label: "Boşluk" }],
          }
        )}
      />
    );
    type("Fark", "-");
    fireEvent.blur(box("Fark"));
    expect(form.errors).toEqual({ delta: "Geçerli bir sayı yazın." });
    press("Satır ekle");
    press("Satır ekle");
    type("Boşluk, 2. satır", "-");
    expect(check({ isComplete: false })).toBeNull();
    // The rows look blank, and stay: the text typed is still in one of them.
    expect(form.errors).toEqual({
      delta: "Geçerli bir sayı yazın.",
      "lines.1.gap": "Geçerli bir sayı yazın.",
    });
    expect(box("Boşluk, 2. satır").value).toBe("-");
  });

  test("the state alone checks what it holds, drawn or not", () => {
    const { result } = renderHook(() => useFormFill({ fields: CARD }));
    act(() => {
      expect(result.current.check()).toBeNull();
    });
    expect(Object.keys(result.current.errors)).toEqual(["brand", "tones"]);
  });

  test("goes into a group whose choice is missing", () => {
    render(
      <Host
        fields={fieldsOf({
          kind: "yes_no",
          code: "ok",
          label: "Uygun mu?",
          required: true,
        })}
      />
    );
    expect(check()).toBeNull();
    expect(document.activeElement?.textContent).toBe("Evet");
  });

  test("a field coded constructor is a field like any other", () => {
    render(
      <Host
        fields={fieldsOf({ kind: "text", code: "constructor", label: "Usta" })}
      />
    );
    expect(box("Usta").value).toBe("");
    expect(check()).toEqual({ constructor: null });
  });
});

describe("a table field", () => {
  const rowNames = () =>
    screen
      .getAllByRole<HTMLInputElement>("textbox", { name: /^Ton no/u })
      .map((each) => each.value);
  const key = (name: string, given: object): boolean =>
    fireEvent.keyDown(box(name), given);

  test("adds, walks and removes rows from the keyboard", () => {
    render(<Host fields={fieldsOf({ ...sampleTable(), maxRows: 3 })} />);
    expect(screen.getByText("Henüz satır yok.")).toBeDefined();
    press("Satır ekle");
    expect(document.activeElement).toBe(box("Ton no, 1. satır"));
    // A blank last row is not followed by another; Enter still saves nothing around it.
    expect(key("Ton no, 1. satır", { key: "Enter" })).toBe(false);
    expect(rowNames()).toEqual([""]);
    type("Ton no, 1. satır", "a");
    key("Gram, 1. satır", { key: "Enter" });
    expect(document.activeElement).toBe(box("Ton no, 2. satır"));
    type("Ton no, 2. satır", "b");
    key("Ton no, 2. satır", { key: "ArrowUp" });
    expect(document.activeElement).toBe(box("Ton no, 1. satır"));
    key("Ton no, 1. satır", { key: "ArrowUp" });
    key("Ton no, 1. satır", { key: "ArrowDown" });
    expect(document.activeElement).toBe(box("Ton no, 2. satır"));
    key("Ton no, 2. satır", { key: "ArrowDown" });
    expect(rowNames()).toEqual(["a", "b"]);
    key("Ton no, 2. satır", { key: "Enter" });
    type("Ton no, 3. satır", "c");
    // Full: no fourth row, and the button says why.
    key("Ton no, 3. satır", { key: "Enter" });
    expect(rowNames()).toEqual(["a", "b", "c"]);
    expect(button("Satır ekle").getAttribute("aria-disabled")).toBe("true");
    // Ctrl+Enter is the form's own, and a list keeps its keys.
    expect(key("Ton no, 3. satır", { key: "Enter", ctrlKey: true })).toBe(true);
    const list = screen.getByRole("combobox", { name: /Karıştırıldı, 1/u });
    list.focus();
    fireEvent.keyDown(list, { key: "Tab" });
    fireEvent.keyDown(screen.getByRole("group", { name: "Tonlar" }), {
      key: "Enter",
    });

    press("2. satırı sil");
    expect(rowNames()).toEqual(["a", "c"]);
    expect(document.activeElement).toBe(button("2. satırı sil"));
    press("2. satırı sil");
    expect(document.activeElement).toBe(button("1. satırı sil"));
    press("1. satırı sil");
    expect(document.activeElement).toBe(button("Satır ekle"));
    expect(form.values["tones"]).toBeNull();
    expect(form.isDirty).toBe(false);
  });

  test("holds every column type in a cell", async () => {
    render(
      <Host
        fields={fieldsOf({
          kind: "table",
          code: "wheels",
          label: "Lastikler",
          columns: [
            { kind: "choice", code: "side", label: "Taraf", options: range(3) },
            {
              kind: "choice",
              code: "faults",
              label: "Kusur",
              multiple: true,
              options: range(2),
            },
            { kind: "scale", code: "wear", label: "Aşınma", min: 0, max: 5 },
            { kind: "text", code: "note", label: "Not", multiline: true },
            { kind: "yes_no", code: "ok", label: "Uygun" },
          ],
        })}
      />
    );
    press("Satır ekle");
    fireEvent.click(screen.getByRole("combobox", { name: /Taraf, 1/u }));
    fireEvent.click(screen.getByRole("option", { name: "Seçenek 1" }));
    press("Seçenek 0");
    type("Aşınma, 1. satır", "7");
    fireEvent.blur(box("Aşınma, 1. satır"));
    expect(form.errors).toEqual({
      "wheels.0.wear": "“Aşınma” için 0 ile 5 arasında bir tam sayı seçin.",
    });
    expect(check()).toBeNull();
    // The sentence stands in the cell, so it does not begin with the row.
    expect(form.errors["wheels.0.wear"]).toBe(
      "“Aşınma” için 0 ile 5 arasında bir tam sayı seçin."
    );
    expect(await violationsInBothThemes()).toEqual([]);
    type("Aşınma, 1. satır", "4");
    expect(check()).toEqual({
      wheels: [{ side: "o1", faults: ["o0"], wear: 4, note: null, ok: null }],
    });
  });
});

describe("the previous response", () => {
  test("is carried over, marked where it is changed, and taken back", async () => {
    render(<Host fields={CARD} previous={LAST} />);
    expect(screen.getByRole("status").textContent).toBe(
      "Son yanıt: 01.12.2026"
    );
    expect(screen.getByText("Önceki: 35 dk")).toBeDefined();
    expect(form.changes).toEqual([]);
    type("Marka", "Loreal");
    press("Aynısını kullan");
    expect(form.values).toMatchObject({ brand: "Wella", wait: q(35) });
    expect(form.isCarried).toBe(true);
    expect(form.changes).toEqual([]);
    press("Geri al");
    expect(form.values).toEqual({ brand: "Loreal" });
    expect(form.isCarried).toBe(false);
    act(() => form.undoPrevious());
    expect(form.values).toEqual({ brand: "Loreal" });

    press("Aynısını kullan");
    type("Gram, 1. satır", "40");
    expect(screen.queryByRole("button", { name: "Geri al" })).toBeNull();
    type("Not", "Uçlara");
    type("Bekleme", "40");
    fireEvent.click(screen.getByRole("combobox", { name: /Karıştırıldı, 1/u }));
    fireEvent.click(screen.getByRole("option", { name: "–" }));
    press("2. satırı sil");
    press("Satır ekle");
    type("Ton no, 2. satır", "9.0");
    expect(form.changes.map(({ code }) => code)).toEqual([
      "tones",
      "wait",
      "note",
    ]);
    expect(
      screen.getAllByRole("listitem").map((line) => line.textContent)
    ).toEqual([
      "Değişti: 7.1, 40 g (Gram: 30 g → 40 g; Karıştırıldı: Evet → –)",
      "Eklendi: 9.0",
      "Çıkarıldı: 8.3, 15 g",
    ]);
    expect(screen.getByText("Önceki: 35 dk · Değişti")).toBeDefined();
    expect(screen.getByText("Önceki: Dipten · Değişti")).toBeDefined();
    expect(await violationsInBothThemes()).toEqual([]);
  });

  test("opens a new form, and names what did not come along", () => {
    const now = fieldsOf(
      { kind: "text", code: "brand", label: "Marka", maxLength: 3 },
      { kind: "photo", code: "photos", label: "Fotoğraflar" },
      { kind: "text", code: "extra", label: "Ek" }
    );
    const before = past(
      "r0",
      "2026-11-05",
      fieldsOf(
        { kind: "text", code: "brand", label: "Marka" },
        { kind: "photo", code: "photos", label: "Fotoğraflar" }
      ),
      {
        brand: "Wella",
        photos: ["a"],
      }
    );
    render(<Host fields={now} previous={before} start="previous" />);
    expect(screen.getByRole("status").textContent).toBe(
      "05.11.2026 tarihli yanıtlar getirildi. Değiştirdiğiniz alanlar işaretlenir. Getirilmeyen alanlar: Marka, Fotoğraflar."
    );
    expect(form.isDirty).toBe(false);
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("marks the changes of a response the engine opened with it", () => {
    render(
      <Host
        fields={CARD}
        previous={LAST}
        start="previous"
        answers={answersOf(CARD, {
          brand: "Loreal",
          wait: q(35),
          tones: LAST.answers["tones"]?.value,
          note: "Dipten",
        })}
      />
    );
    expect(form.changes.map(({ code }) => code)).toEqual(["brand"]);
  });

  test("tells a row that went with the columns it was filled on", () => {
    const before = fieldsOf({
      ...sampleTable(),
      columns: [
        { kind: "text", code: "tone", label: "Ton no" },
        { kind: "text", code: "gram", label: "Gram" },
      ],
    });
    render(
      <Host
        fields={fieldsOf(sampleTable())}
        previous={past("r0", "2026-11-05", before, {
          tones: [{ tone: "7.1", gram: "az" }],
        })}
        start="previous"
      />
    );
    press("1. satırı sil");
    expect(screen.getByRole("listitem").textContent).toBe("Çıkarıldı: 7.1, az");
  });

  test("without one there is nothing to take", () => {
    render(<Host fields={CARD} start="previous" />);
    act(() => form.takePrevious());
    expect(form.isCarried).toBe(false);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("photos and a signature", () => {
  const fields = fieldsOf(
    {
      kind: "photo",
      code: "photos",
      label: "Fotoğraflar",
      required: true,
      help: "En az bir",
    },
    { kind: "signature", code: "sign", label: "İmza", required: true }
  );
  const signature: Signature = {
    ref: "a1",
    signer: "Ayşe",
    signedAt: "2026-12-20T09:00:00.000Z",
  };

  test("are drawn by the program's controls", () => {
    const photo: FillPorts["photo"] = ({
      id,
      field,
      value,
      onChange,
      error,
      hint,
      isDisabled,
    }) => (
      <button
        type="button"
        id={id}
        disabled={isDisabled}
        onClick={() => onChange([...(value ?? []), "p"])}
      >
        {[field.label, value?.length ?? 0, hint, error ?? "tamam"].join("|")}
      </button>
    );
    const sign: FillPorts["signature"] = ({ value, onChange, error, hint }) => (
      <button
        type="button"
        onClick={() => onChange(value === null ? signature : null)}
      >
        {["imza", value?.signer, hint, error].join("|")}
      </button>
    );
    render(<Host fields={fields} ports={{ photo, signature: sign }} />);
    expect(check()).toBeNull();
    press("Fotoğraflar|0|En az bir|Bu alanı doldurun.");
    press("imza|||Bu alanı doldurun.");
    expect(button("Fotoğraflar|1|En az bir|tamam")).toBeDefined();
    expect(check()).toEqual({ photos: ["p"], sign: signature });
  });

  test("say so where the program has no control, the refusal too", async () => {
    render(<Host fields={fields} />);
    expect(screen.getByText("Fotoğraf bu ekranda eklenemez.")).toBeDefined();
    expect(screen.getByText("İmza bu ekranda alınamaz.")).toBeDefined();
    expect(check()).toBeNull();
    expect(screen.getAllByText("Bu alanı doldurun.")).toHaveLength(2);
    expect(await violationsInBothThemes()).toEqual([]);
  });
});

describe("the dialog", () => {
  const open = (
    props: Partial<FormFillDialogProps> = {},
    wrap = (ui: ReactElement) => ui
  ) => {
    const onSave = vi.fn<FormFillDialogProps["onSave"]>();
    const onClose = vi.fn<() => void>();
    render(
      wrap(
        <FormFillDialog
          title="Renk kartı"
          fields={CARD}
          previous={LAST}
          onSave={onSave}
          onClose={onClose}
          {...props}
        />
      )
    );
    return { onSave, onClose };
  };
  const save = async (name = "Kaydet") => {
    await act(async () => {
      press(name);
      await Promise.resolve();
    });
  };
  const failing = (cause: unknown) => () => Promise.reject(cause as Error);

  test("saves the values, with what the program adds beside them", async () => {
    const { onSave } = open({
      description: "Ayşe Yılmaz",
      testId: "card",
      submitLabel: "Kartı kaydet",
      ports: {},
      children: ({ changes }) => <p>{changes.length} değişiklik</p>,
    });
    await save("Kartı kaydet");
    expect(onSave).not.toHaveBeenCalled();
    press("Aynısını kullan");
    type("Bekleme", "40");
    expect(screen.getByText("1 değişiklik")).toBeDefined();
    await save("Kartı kaydet");
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      brand: "Wella",
      wait: q(40),
    });
    expect(onSave.mock.calls[0]?.[1].changes).toHaveLength(1);
  });

  test("Enter in a cell never saves", () => {
    const { onSave } = open({ start: "previous" });
    fireEvent.keyDown(box("Gram, 1. satır"), { key: "Enter" });
    expect(onSave).not.toHaveBeenCalled();
  });

  test("puts a refused save under its fields and says the rest", async () => {
    const refusal = (fields: { field: string; message: string }[]) =>
      failing(new DynamicFormError("Kaydedilemedi.", "INVALID", { fields }));
    const issues = [
      { field: "answers.brand", message: "Marka listede yok." },
      { field: "answers.tones.1.gram", message: "2. satır: Çok az." },
      { field: "answers.tones.1.gram", message: "ikinci" },
    ];
    open({ start: "previous", isComplete: false, onSave: refusal(issues) });
    await save();
    expect(
      screen.getAllByRole("alert").map((each) => each.textContent)
    ).toEqual(["Marka listede yok.", "Çok az."]);
  });

  test("says a refusal no field holds", async () => {
    open({
      start: "previous",
      onSave: failing(
        new DynamicFormError("Kaydedilemedi.", "INVALID", {
          fields: [
            { field: "answers.gone", message: "Bu alan yok." },
            { field: "brand", message: "x" },
          ],
        })
      ),
    });
    await save();
    expect(screen.getByRole("alert").textContent).toBe("Bu alan yok.");
  });

  test("says a failure in the program's words, never a raw message", async () => {
    open({
      start: "previous",
      onSave: failing(new DynamicFormError("Form tamamlanmış.", "CONFLICT")),
    });
    await save();
    expect(screen.getByRole("alert").textContent).toBe("Form tamamlanmış.");
  });

  test("a failure that is no refusal", async () => {
    open(
      { start: "previous", onSave: failing(new Error("ECONNRESET")) },
      (ui) => (
        <DynamicFormTextsProvider texts={{ fill: { saveFailed: "Olmadı." } }}>
          {ui}
        </DynamicFormTextsProvider>
      )
    );
    await save();
    expect(screen.getByRole("alert").textContent).toBe("Olmadı.");
  });

  test("the program's own sentence for a failure; a short form without a table", async () => {
    const fields: Field[] = fieldsOf({ kind: "text", code: "a", label: "A" });
    open({
      fields,
      previous: null,
      sayError: () => "Bağlantı yok.",
      onSave: failing(new Error("x")),
    });
    await save();
    expect(screen.getByRole("alert").textContent).toBe("Bağlantı yok.");
  });
});
