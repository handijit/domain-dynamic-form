import { describe, expect, test } from "vitest";

import * as pure from "../lib/index";
import * as sqlite from "../lib/sqlite";
import * as testing from "../lib/testing";

// The public surface of every entry, name for name (NPM_PACKAGE.md section 12): a name missing
// or added here is a breaking change or a new feature, never an accident.

const PURE_EXPORTS = [
  "CODE_PATTERN",
  "DYNAMIC_FORM_TEXTS",
  "DynamicFormError",
  "FIELD_KINDS",
  "LIMITS",
  "NUMBER_SCALE",
  "REF_TYPE_PATTERN",
  "TEMPLATE_STATUSES",
  "answerNormal",
  "checkAnswer",
  "checkFields",
  "compareAnswers",
  "fillText",
  "formatNumber",
  "invalidFields",
  "isAnswered",
  "isDynamicFormError",
  "mergeDynamicFormTexts",
  "normalAnswers",
  "normalValue",
  "reviveDynamicFormError",
  "sameValue",
  "validateAnswers",
] as const;

const SQLITE_EXPORTS = [
  "DYNAMIC_FORM_MODULE",
  "DYNAMIC_FORM_SCHEMA_SQL",
  "DYNAMIC_FORM_SCHEMA_STEPS",
  "DYNAMIC_FORM_SCHEMA_VERSION",
  "DYNAMIC_FORM_TABLES",
  "answerId",
  "createDynamicFormService",
  "dynamicFormSchemaVersion",
  "migrateDynamicFormSchema",
] as const;

const TESTING_EXPORTS = [
  "createEventLog",
  "sampleFields",
  "templateInput",
] as const;

describe("public entry points", () => {
  test("should expose exactly the documented surface of the pure entry", () => {
    expect(Object.keys(pure).sort()).toEqual([...PURE_EXPORTS].sort());
  });

  test("should expose exactly the documented surface of the sqlite entry", () => {
    expect(Object.keys(sqlite).sort()).toEqual([...SQLITE_EXPORTS].sort());
  });

  test("should expose exactly the documented surface of the testing entry", () => {
    expect(Object.keys(testing).sort()).toEqual([...TESTING_EXPORTS].sort());
  });

  test("should keep the constant lists frozen", () => {
    for (const list of [
      pure.FIELD_KINDS,
      pure.TEMPLATE_STATUSES,
      pure.LIMITS,
      sqlite.DYNAMIC_FORM_TABLES,
    ])
      expect(Object.isFrozen(list)).toBe(true);
    expect(pure.FIELD_KINDS).toHaveLength(8);
    expect(pure.NUMBER_SCALE).toBe(4);
  });
});
