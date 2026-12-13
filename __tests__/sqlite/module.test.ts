import { DatabaseSync } from "node:sqlite";

import {
  migrateDataTables,
  migrateModule,
  moduleSchemaVersion,
} from "@handijitcom/data/sqlite";
import { describe, expect, test } from "vitest";

import {
  DYNAMIC_FORM_MODULE,
  DYNAMIC_FORM_SCHEMA_VERSION,
  DYNAMIC_FORM_TABLES,
} from "../../lib/sqlite";

describe("DYNAMIC_FORM_MODULE", () => {
  test("should declare the module an engine's migration chain takes, frozen", () => {
    expect(DYNAMIC_FORM_MODULE.name).toBe("dynamicform");
    expect(DYNAMIC_FORM_MODULE.layer).toBe("domain");
    expect(DYNAMIC_FORM_MODULE.after).toEqual([]);
    expect(DYNAMIC_FORM_MODULE.tables).toEqual(
      Object.values(DYNAMIC_FORM_TABLES)
    );
    expect(DYNAMIC_FORM_MODULE.steps).toHaveLength(DYNAMIC_FORM_SCHEMA_VERSION);
    expect(
      DYNAMIC_FORM_MODULE.tables.every(
        (table) => table.prefix === "dynamicform_"
      )
    ).toBe(true);
    for (const part of [
      DYNAMIC_FORM_MODULE,
      DYNAMIC_FORM_MODULE.tables,
      DYNAMIC_FORM_MODULE.after,
    ])
      expect(Object.isFrozen(part)).toBe(true);
  });

  test("should bring a new file to the package's version with its steps", () => {
    const db = new DatabaseSync(":memory:");
    migrateDataTables(db);
    expect(
      migrateModule(db, {
        name: DYNAMIC_FORM_MODULE.name,
        steps: DYNAMIC_FORM_MODULE.steps,
      })
    ).toEqual({ from: 0, to: DYNAMIC_FORM_SCHEMA_VERSION });
    expect(moduleSchemaVersion(db, "dynamicform")).toBe(
      DYNAMIC_FORM_SCHEMA_VERSION
    );
    db.close();
  });
});
