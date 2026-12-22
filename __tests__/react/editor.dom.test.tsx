import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ProgramRefusalError } from "@handijitcom/app-kit";
import { AppKitProvider } from "@handijitcom/app-kit/react";
import { ToastHub } from "@handijitcom/ui";
import { describe, expect, test, vi } from "vitest";

import { checkFields, DynamicFormError, fieldCode } from "../../lib/index";
import type { Field, FieldInput } from "../../lib/index";
import { FormFieldDialog, FormFieldsEditor } from "../../lib/react";
import { sampleFields, sampleTable } from "../../lib/testing";
import { violationsInBothThemes } from "../support/dom";

const soundly = (input: readonly FieldInput[]): Field[] => {
  const { fields, issues } = checkFields(input);
  expect(issues).toEqual([]);
  return fields;
};
const box = (name: string | RegExp): HTMLElement =>
  screen.getByRole("textbox", { name });
const type = (name: string | RegExp, value: string): void => {
  fireEvent.focus(box(name));
  fireEvent.change(box(name), { target: { value } });
  fireEvent.blur(box(name));
};
const press = async (name: string | RegExp): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
    await Promise.resolve();
  });
};
const choose = (label: string | RegExp, option: string): void => {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: option }));
};

/** The dialog of a new field, or of `field`; answers what it saved, checked as the service does. */
const open = (field: FieldInput | null = null, others: FieldInput[] = []) => {
  const fields =
    field === null && others.length === 0
      ? []
      : soundly([...others, ...(field === null ? [] : [field])]);
  const onSave = vi.fn();
  render(
    <AppKitProvider>
      <main>
        <FormFieldDialog
          field={field === null ? null : (fields.at(-1) as Field)}
          fields={fields}
          onSave={onSave}
          onClose={vi.fn()}
          testId="dialog"
        />
      </main>
    </AppKitProvider>
  );
  return {
    fields,
    onSave,
    saved: async (): Promise<Field> => {
      await press("Kaydet");
      expect(onSave).toHaveBeenCalledTimes(1);
      const list = soundly(onSave.mock.calls[0]?.[0] as FieldInput[]);
      return (field === null ? list.at(-1) : list[fields.length - 1]) as Field;
    },
  };
};

test("fieldCode makes a code of a label, unlike those taken", () => {
  expect(fieldCode("Uyku süresi (saat)")).toBe("uyku_suresi_saat");
  expect(fieldCode("IŞIK ığü")).toBe("isik_igu");
  expect(fieldCode("2. gün")).toBe("s_2_gun");
  expect(fieldCode("???")).toBe("s_soru");
  expect(fieldCode("Ağrı", ["agri", "agri_2"])).toBe("agri_3");
  expect(fieldCode("a".repeat(39) + " b")).toHaveLength(39);
});

describe("FormFieldDialog", () => {
  test("adds a text question, the plainest one", async () => {
    const dialog = open(null, [
      { kind: "signature", code: "imza", label: "İ" },
    ]);
    type(/^Soru(\(|$)/, " İmza ");
    type("Bölüm", "Genel");
    type("Açıklama", "Kısaca");
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Yanıtsız bırakılamaz" })
    );
    expect(await dialog.saved()).toEqual({
      kind: "text",
      code: "imza_2",
      label: "İmza",
      section: "Genel",
      help: "Kısaca",
      required: true,
      multiline: true,
      maxLength: 2000,
    });
  });

  test("adds each type with what it needs", async () => {
    const add = async (
      kind: string,
      fill: () => void
    ): Promise<Partial<Field>> => {
      const dialog = open();
      type(/^Soru(\(|$)/, "Soru");
      choose(/Yanıt türü/, kind);
      fill();
      const field = await dialog.saved();
      document.body.replaceChildren();
      return field;
    };
    expect(
      await add("Evet / hayır", () => choose("Olağan yanıt", "Hayır"))
    ).toMatchObject({ kind: "yes_no", normal: false });
    expect(
      await add("Evet / hayır", () => {
        choose("Olağan yanıt", "Evet");
        choose("Olağan yanıt", "Yok");
      })
    ).toMatchObject({ kind: "yes_no", normal: null });
    expect(
      await add("Seçenekler", () => {
        type(/Seçenekler/, "Az\n\n Çok \nAz");
        fireEvent.click(
          screen.getByRole("checkbox", { name: "Birden çok seçilebilir" })
        );
      })
    ).toMatchObject({
      multiple: true,
      options: [
        { code: "az", label: "Az" },
        { code: "cok", label: "Çok" },
        { code: "az_2", label: "Az" },
      ],
    });
    expect(
      await add("Sayı", () => {
        type(/^Birim(\(|$)/, "kg");
        choose("Ondalık basamak", "2");
      })
    ).toMatchObject({ kind: "number", unit: "kg", decimals: 2 });
    expect(
      await add("Ölçüm (olağan aralığıyla)", () => {
        choose("Ondalık basamak", "1");
        type(/^Olağan en az(\(|$)/, "36,1");
        type(/^Olağan en çok(\(|$)/, "37,5");
      })
    ).toMatchObject({ decimals: 1, lower: 361_000, upper: 375_000 });
    expect(
      await add("Puan ölçeği", () => {
        type(/^Başı(\(|$)/, "1");
        type(/^Sonu(\(|$)/, "5");
        type("Başının anlamı", "Hiç");
        type("Sonunun anlamı", "Çok");
      })
    ).toMatchObject({ min: 1, max: 5, minLabel: "Hiç", maxLabel: "Çok" });
    expect(
      await add("Tablo", () => type(/Sütunlar/, "İlaç\nDoz"))
    ).toMatchObject({
      columns: [
        { kind: "text", code: "ilac", label: "İlaç" },
        { kind: "text", code: "doz", label: "Doz" },
      ],
    });
    expect(await add("Fotoğraf", () => undefined)).toMatchObject({
      kind: "photo",
    });
    expect(await add("İmza", () => undefined)).toMatchObject({
      kind: "signature",
    });
  });

  // Guard: a change of the words gave a new code, and dropped what the dialog does not ask.
  test("keeps a saved question's code, type and what it does not ask", async () => {
    for (const field of [...sampleFields(), sampleTable()]) {
      const dialog = open(field);
      const before = dialog.fields[0] as Field;
      expect(screen.queryByRole("combobox", { name: /Yanıt türü/ })).toBeNull();
      type(/^Soru(\(|$)/, "Yeni sözü");
      expect(await dialog.saved()).toEqual({ ...before, label: "Yeni sözü" });
      document.body.replaceChildren();
    }
  });

  test("keeps an option's code and normal, whatever is written beside it", async () => {
    const dialog = open({
      kind: "choice",
      code: "agri",
      label: "Ağrı",
      options: [
        { code: "x1", label: "Yok", normal: true },
        { code: "x2", label: "Var" },
      ],
    });
    type(/Seçenekler/, "Hafif\nYok\nVar");
    expect(await dialog.saved()).toMatchObject({
      options: [
        { code: "hafif", label: "Hafif", normal: false },
        { code: "x1", label: "Yok", normal: true },
        { code: "x2", label: "Var", normal: false },
      ],
    });
  });

  test("says what is missing under its field and asks nothing", async () => {
    const dialog = open();
    const missing = async (kind: string, message: string): Promise<void> => {
      choose(/Yanıt türü/, kind);
      await press("Kaydet");
      expect(screen.getByText(message)).toBeTruthy();
    };
    await press("Kaydet");
    expect(screen.getByText("Soruyu yazın.")).toBeTruthy();
    type(/^Soru(\(|$)/, "Soru");
    await missing("Tablo", "En az bir sütun yazın.");
    type(/Sütunlar/, "Tek");
    await missing("Seçenekler", "En az iki seçenek yazın.");
    await missing(
      "Ölçüm (olağan aralığıyla)",
      "Olağan aralığın en az bir ucunu yazın."
    );
    choose(/Yanıt türü/, "Puan ölçeği");
    type(/^Başı(\(|$)/, "");
    type(/^Sonu(\(|$)/, "");
    await press("Kaydet");
    expect(
      screen.getByText("Ölçeğin sonu başından büyük olmalı.")
    ).toBeTruthy();
    expect(dialog.onSave).not.toHaveBeenCalled();
    expect(await violationsInBothThemes()).toEqual([]);
  });

  test("puts a refusal under its field, and what it does not show over the buttons", async () => {
    const dialog = open();
    type(/^Soru(\(|$)/, "Soru");
    const refuse = async (cause: unknown): Promise<void> => {
      dialog.onSave.mockRejectedValueOnce(cause);
      await press("Kaydet");
    };
    const refusal = (field: string, message: string) =>
      new DynamicFormError(message, "INVALID", {
        fields: [{ field, message }],
      });
    await refuse(refusal("fields.0.help", "Çok uzun."));
    expect(box("Açıklama").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getAllByText("Çok uzun.")).toHaveLength(1);
    await refuse(refusal("fields", "Alan çok."));
    expect(screen.getByText("Alan çok.")).toBeTruthy();
    await refuse(refusal("fields.0.min", "Uç yanlış."));
    expect(screen.getByText("Uç yanlış.")).toBeTruthy();
    // As it crosses to the page.
    await refuse(
      new ProgramRefusalError({
        ok: false,
        message: "Kayıt değişti.",
        code: "VERSION_CONFLICT",
        fields: [],
      })
    );
    expect(screen.getByText("Kayıt değişti.")).toBeTruthy();
    await refuse(new Error("disk"));
    expect(
      screen.getByText("Form kaydedilemedi. Yeniden deneyin.")
    ).toBeTruthy();
  });
});

describe("FormFieldsEditor", () => {
  const FIELDS: FieldInput[] = [
    { kind: "yes_no", code: "a", label: "Ateş var mı?", required: true },
    { kind: "text", code: "b", label: "Not", section: "Son" },
  ];
  const show = (input: readonly FieldInput[], onSave = vi.fn()) => {
    render(
      <AppKitProvider>
        <main>
          <FormFieldsEditor
            fields={input.length === 0 ? [] : soundly(input)}
            onSave={onSave}
            footer="Yayınlayınca geçerli olur."
            testId="editor"
          />
          <ToastHub />
        </main>
      </AppKitProvider>
    );
    return onSave;
  };
  const row = (name: RegExp) => within(screen.getByRole("row", { name }));
  const codes = (onSave: ReturnType<typeof vi.fn>) =>
    (onSave.mock.calls.at(-1)?.[0] as FieldInput[]).map(({ code }) => code);

  test("a field alone needs no name for the tests", () => {
    render(
      <AppKitProvider>
        <FormFieldDialog
          field={null}
          fields={[]}
          onSave={vi.fn()}
          onClose={vi.fn()}
        />
      </AppKitProvider>
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  test("starts empty and adds the first question", async () => {
    const onSave = show([]);
    expect(screen.getByText("Henüz soru yok.")).toBeTruthy();
    await press("Soru ekle");
    type(/^Soru(\(|$)/, "Uyku");
    await press("Kaydet");
    expect(codes(onSave)).toEqual(["uyku"]);
    expect(screen.queryByTestId("form-field-dialog")).toBeNull();
  });

  test("orders, changes and takes off, each saved at once", async () => {
    const onSave = show(FIELDS);
    expect(row(/Ateş var mı\? \(zorunlu\)/)).toBeTruthy();
    const act_ = async (name: RegExp, button: string): Promise<void> => {
      await act(async () => {
        fireEvent.click(row(name).getByRole("button", { name: button }));
        await Promise.resolve();
      });
    };
    await act_(/Ateş/, "Aşağı");
    expect(codes(onSave)).toEqual(["b", "a"]);
    await act_(/Not/, "Yukarı");
    expect(codes(onSave)).toEqual(["b", "a"]);
    fireEvent.click(screen.getByText("Not"));
    type(/^Soru(\(|$)/, "Notlar");
    await press("Kaydet");
    expect(onSave.mock.calls.at(-1)?.[0]).toMatchObject([
      { code: "a" },
      { code: "b", label: "Notlar" },
    ]);
    await act_(/Ateş/, "Çıkar");
    expect(screen.getByText("“Ateş var mı?” çıkarılsın mı?")).toBeTruthy();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Çıkar" }).at(-1) as HTMLElement
    );
    await waitFor(() => expect(codes(onSave)).toEqual(["b"]));
    expect(await violationsInBothThemes()).toEqual([]);
  });

  test("says why a change was refused, and closes a dialog left alone", async () => {
    const onSave = show(FIELDS);
    onSave.mockRejectedValueOnce(
      new DynamicFormError("Kayıt başka yerde değişti.", "CONFLICT")
    );
    fireEvent.click(row(/Not/).getByRole("button", { name: "Yukarı" }));
    expect(await screen.findByText("Kayıt başka yerde değişti.")).toBeTruthy();
    onSave.mockRejectedValueOnce(new Error("disk"));
    fireEvent.click(row(/Not/).getByRole("button", { name: "Yukarı" }));
    expect(
      await screen.findByText("Form kaydedilemedi. Yeniden deneyin.")
    ).toBeTruthy();
    await press("Soru ekle");
    await press("Vazgeç");
    expect(screen.queryByTestId("form-field-dialog")).toBeNull();
  });

  test("the program says a failure in its own words", async () => {
    const onSave = vi.fn().mockRejectedValue(new Error("x"));
    render(
      <AppKitProvider>
        <main>
          <FormFieldsEditor
            fields={soundly(FIELDS)}
            onSave={onSave}
            sayError={() => "Olmadı."}
          />
          <ToastHub />
        </main>
      </AppKitProvider>
    );
    fireEvent.click(row(/Not/).getByRole("button", { name: "Yukarı" }));
    expect(await screen.findByText("Olmadı.")).toBeTruthy();
    await press("Soru ekle");
    type(/^Soru(\(|$)/, "Uyku");
    await press("Kaydet");
    expect(
      within(screen.getByTestId("form-field-dialog")).getByText("Olmadı.")
    ).toBeTruthy();
  });
});
