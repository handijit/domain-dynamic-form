import { describe, expect, test } from "vitest";

import { checkFields } from "../../lib/index";

// The rare inputs of the pure entry: a bridge may send anything.

describe("checkFields", () => {
  test("refuses an option code or label that is not text and keeps it empty", () => {
    const { fields: read, issues } = checkFields([
      {
        kind: "choice",
        code: "c",
        label: "C",
        options: [
          { code: "a", label: 5 },
          { code: 7, label: "B" },
        ],
      },
    ]);
    expect(issues.map((issue) => issue.field)).toEqual([
      "fields.0.options.0.label",
      "fields.0.options.1.code",
    ]);
    expect(issues[0]?.message).toBe("Seçeneğin etiketini yazın.");
    expect(read[0]).toMatchObject({
      options: [
        { code: "a", label: "" },
        { code: "", label: "B" },
      ],
    });
  });
});
