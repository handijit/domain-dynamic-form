import { DatabaseSync } from "node:sqlite";

import { migrateDataTables } from "@handijitcom/data/sqlite";
import { describe, expect, test } from "vitest";

import {
  DYNAMIC_FORM_SCHEMA_SQL,
  DYNAMIC_FORM_SCHEMA_STEPS,
  DYNAMIC_FORM_SCHEMA_VERSION,
  DYNAMIC_FORM_TABLES,
  dynamicFormSchemaVersion,
  migrateDynamicFormSchema,
} from "../../lib/sqlite";
import { openForms } from "../support/db";

const fresh = (): DatabaseSync => {
  const db = new DatabaseSync(":memory:");
  migrateDataTables(db);
  return db;
};

describe("the module's tables", () => {
  test("are one schema step, migrated once and recorded", () => {
    const db = fresh();
    expect(DYNAMIC_FORM_SCHEMA_STEPS).toEqual([DYNAMIC_FORM_SCHEMA_SQL]);
    expect(DYNAMIC_FORM_SCHEMA_VERSION).toBe(1);
    expect(dynamicFormSchemaVersion(db)).toBe(0);
    expect(migrateDynamicFormSchema(db)).toEqual({ from: 0, to: 1 });
    expect(migrateDynamicFormSchema(db)).toEqual({ from: 1, to: 1 });
    expect(dynamicFormSchemaVersion(db)).toBe(1);
  });

  test("migrate inside the caller's transaction", () => {
    const db = fresh();
    let used = 0;
    const transaction = <T>(run: () => T): T => {
      used += 1;
      db.exec("BEGIN");
      const result = run();
      db.exec("COMMIT");
      return result;
    };
    expect(migrateDynamicFormSchema(db, { transaction })).toEqual({
      from: 0,
      to: 1,
    });
    expect(used).toBe(1);
  });

  test("declare every column the SQL makes, with no sensitive table or column", () => {
    const { db } = openForms();
    for (const [key, table] of Object.entries(DYNAMIC_FORM_TABLES)) {
      if (key === "schema") continue;
      const columns = (
        db.prepare(`PRAGMA table_info(${table.name})`).all() as {
          name: string;
        }[]
      ).map((column) => column.name);
      for (const column of Object.keys(table.columns))
        expect(columns, `${table.name}.${column}`).toContain(column);
      expect(columns).not.toContain("sensitive");
    }
    expect(
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'dynamicform_%' ORDER BY name"
        )
        .all()
        .map((row) => (row as { name: string }).name)
    ).toEqual([
      "dynamicform_answer",
      "dynamicform_response",
      "dynamicform_revision",
      "dynamicform_schema",
      "dynamicform_template",
    ]);
  });
});
