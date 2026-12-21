import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { AnswerComparison, FormAnswers } from "../../lib/react";
import type { AnswerPorts } from "../../lib/react";
import { sampleFields, sampleTable } from "../../lib/testing";
import { violationsInBothThemes } from "../support/dom";
import { answersOf, fieldsOf, past, q } from "../support/responses";

const FIELDS = fieldsOf(...sampleFields(), sampleTable());
const VALUES = {
  brake_noise: true,
  tyres: "ok",
  odometer: q(125_000),
  photos: ["a", "b"],
  signature: { ref: "s", signer: "Ayşe", signedAt: "2026-12-20T09:00:00.000Z" },
  tones: [{ tone: "7.1", gram: q(30), mixed: null }],
};
const PORTS: AnswerPorts = {
  photo: (refs, field) => <em>{`${field.code}:${refs.join("+")}`}</em>,
  signature: ({ ref }, field) => <em>{`${field.code}:${ref}`}</em>,
};

describe("a response read", () => {
  test("shows each answer in words, the table's rows, and what is out of normal", async () => {
    render(
      <main>
        <FormAnswers
          fields={FIELDS}
          answers={answersOf(FIELDS, VALUES, { brake_noise: "Sol önden" })}
          testId="answers"
        />
      </main>
    );
    const text = screen.getByTestId("answers").textContent;
    for (const part of [
      "Ön kontrol",
      "Evet",
      "Uygun",
      "125000 km",
      "Not: Sol önden",
      "2 fotoğraf",
      "Ayşe, 20.12.2026",
    ])
      expect(text).toContain(part);
    expect(screen.getAllByText("Normal dışı")).toHaveLength(1);
    const table = screen.getByRole("table", { name: "Tonlar" });
    expect(
      within(table)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toEqual(["7.1", "30 g", "–"]);
    // The scale was not answered.
    expect(screen.getByText("Yakıt seviyesi").parentElement?.textContent).toBe(
      "Yakıt seviyesi–"
    );
    expect(await violationsInBothThemes()).toEqual([]);
  });

  test("leaves the unanswered out when asked, draws the program's pictures", () => {
    const { rerender } = render(
      <FormAnswers
        fields={FIELDS}
        answers={answersOf(FIELDS, VALUES)}
        ports={PORTS}
        isEmptyShown={false}
      />
    );
    expect(screen.queryByText("Yakıt seviyesi")).toBeNull();
    expect(screen.getByText("photos:a+b")).toBeDefined();
    expect(screen.getByText("signature:s")).toBeDefined();
    rerender(<FormAnswers fields={FIELDS} answers={{}} isEmptyShown={false} />);
    expect(screen.getByText("Bu formda yanıt yok.")).toBeDefined();
  });
});

describe("responses side by side", () => {
  const CARD = fieldsOf(
    { kind: "text", code: "brand", label: "Marka" },
    sampleTable(),
    { kind: "number", code: "wait", label: "Bekleme", unit: "dk" },
    { kind: "scale", code: "pain", label: "Ağrı", min: 0, max: 9 },
    { kind: "number", code: "count", label: "Adet" }
  );
  const OLD = fieldsOf(
    { kind: "text", code: "brand", label: "Marka" },
    {
      ...sampleTable(),
      columns: [{ kind: "text", code: "gram", label: "Gram" }],
    },
    { kind: "text", code: "wait", label: "Bekleme" },
    { kind: "text", code: "gone", label: "Eski alan" }
  );
  const tone = (name: string, gram: number) => ({
    tone: name,
    gram: q(gram),
    mixed: null,
  });
  const RESPONSES = [
    past("c", "2026-12-01", CARD, {
      brand: "Wella",
      tones: [tone("7.1", 40), tone("8.3", 15), tone("5", 1)],
      wait: q(35),
      pain: 2,
      count: q(3),
    }),
    past("b", "2026-11-01", CARD, {
      brand: "Wella",
      tones: [tone("7.1", 30), tone("8.3", 15), tone("6.0", 5)],
      wait: q(30),
      pain: 5,
      count: q(3),
    }),
    past("a", "2026-10-01", OLD, {
      tones: [{ gram: "az" }],
      wait: "yarım saat",
      gone: "x",
    }),
  ];
  const rowOf = (name: string) =>
    within(
      screen
        .getByRole("rowheader", { name: new RegExp(`^${name}`, "u") })
        .closest("tr") as HTMLElement
    )
      .getAllByRole("cell")
      .map(
        (cell) =>
          [...cell.querySelectorAll("li")]
            .map((line) => line.textContent)
            .join(" / ") || cell.textContent
      );

  test("marks what moved since the older one, each read with its own fields", async () => {
    render(
      <main>
        <AnswerComparison responses={RESPONSES} testId="cards" />
      </main>
    );
    expect(
      screen.getAllByRole("columnheader").map((head) => head.textContent)
    ).toEqual(["Alan", "01.12.2026", "01.11.2026", "01.10.2026"]);
    expect(rowOf("Marka")).toEqual(["Wella", "Wella", "–"]);
    expect(rowOf("Tonlar")).toEqual([
      "Değişti: 7.1, 40 g (Gram: 30 g → 40 g) / 8.3, 15 g / Eklendi: 5, 1 g / Çıkarıldı: 6.0, 5 g",
      "Eklendi: 7.1, 30 g / Eklendi: 8.3, 15 g / Eklendi: 6.0, 5 g / Çıkarıldı: az",
      "az",
    ]);
    expect(rowOf("Bekleme")).toEqual(["35 dk (+5 dk)", "30 dk", "yarım saat"]);
    expect(rowOf("Ağrı")).toEqual(["2 (-3)", "5", "–"]);
    expect(rowOf("Adet")).toEqual(["3", "3", "–"]);
    expect(rowOf("Eski alan")).toEqual(["–", "–", "x"]);
    expect(await violationsInBothThemes()).toEqual([]);
  });

  test("names the sides as the program says; an empty table is a dash", () => {
    render(
      <AnswerComparison
        label="Son iki kart"
        responses={[
          past("b", "2026-11-01", CARD, {}),
          past("a", "2026-10-01", CARD, {}),
        ]}
        titleOf={({ id }) => `Kart ${id}`}
        ports={PORTS}
      />
    );
    expect(screen.getByRole("table", { name: "Son iki kart" })).toBeDefined();
    expect(screen.getByRole("columnheader", { name: "Kart b" })).toBeDefined();
    expect(rowOf("Tonlar")).toEqual(["–", "–"]);
  });
});
