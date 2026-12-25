import { describe, expect, test } from "vitest";

import * as pure from "../lib/index";
import * as react from "../lib/react";
import * as sqlite from "../lib/sqlite";
import * as testing from "../lib/testing";

// The public surface of every entry, name for name (NPM_PACKAGE.md section 12): a name missing
// or added here is a breaking change or a new feature, never an accident.

const PURE_EXPORTS = [
  "CODE_PATTERN",
  "COLUMN_KINDS",
  "DYNAMIC_FORM_TEXTS",
  "DynamicFormError",
  "FIELD_KINDS",
  "LIMITS",
  "NUMBER_SCALE",
  "REF_TYPE_PATTERN",
  "TEMPLATE_STATUSES",
  "answerNormal",
  "answerText",
  "checkAnswer",
  "checkFields",
  "compareAnswers",
  "fillText",
  "fieldCode",
  "formChannels",
  "formOperations",
  "formTemplateRecord",
  "formatNumber",
  "invalidFields",
  "isAnswered",
  "isDynamicFormError",
  "mergeDynamicFormTexts",
  "normalAnswers",
  "normalText",
  "normalValue",
  "prefillAnswers",
  "printAnswers",
  "reviveDynamicFormError",
  "sameValue",
  "validateAnswers",
  "withUnit",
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
  "formOps",
  "formTemplateService",
  "migrateDynamicFormSchema",
] as const;

const REACT_EXPORTS = [
  "AnswerComparison",
  "DynamicFormTextsProvider",
  "FormAnswers",
  "FormFill",
  "FormFillDialog",
  "FormFieldDialog",
  "FormFieldsEditor",
  "useDynamicFormTexts",
  "useFormFill",
] as const;

const TESTING_EXPORTS = [
  "createEventLog",
  "sampleFields",
  "sampleTable",
  "templateInput",
] as const;

describe("public entry points", () => {
  test("should expose exactly the documented surface of the pure entry", () => {
    expect(Object.keys(pure).sort()).toEqual([...PURE_EXPORTS].sort());
  });

  test("should expose exactly the documented surface of the sqlite entry", () => {
    expect(Object.keys(sqlite).sort()).toEqual([...SQLITE_EXPORTS].sort());
  });

  test("should expose exactly the documented surface of the react entry", () => {
    expect(Object.keys(react).sort()).toEqual([...REACT_EXPORTS].sort());
  });

  test("should expose exactly the documented surface of the testing entry", () => {
    expect(Object.keys(testing).sort()).toEqual([...TESTING_EXPORTS].sort());
  });

  test("should keep the constant lists frozen", () => {
    for (const list of [
      pure.FIELD_KINDS,
      pure.COLUMN_KINDS,
      pure.TEMPLATE_STATUSES,
      pure.LIMITS,
      sqlite.DYNAMIC_FORM_TABLES,
    ])
      expect(Object.isFrozen(list)).toBe(true);
    expect(pure.FIELD_KINDS).toHaveLength(9);
    expect(pure.NUMBER_SCALE).toBe(4);
  });
});
