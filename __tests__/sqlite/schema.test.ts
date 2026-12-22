import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

import {
  createDataContext,
  migrateDataTables,
  migrateModule,
} from "@handijitcom/data/sqlite";
import { describe, expect, test } from "vitest";

import {
  createDynamicFormService,
  DYNAMIC_FORM_SCHEMA_SQL,
  DYNAMIC_FORM_SCHEMA_STEPS,
  DYNAMIC_FORM_SCHEMA_VERSION,
  DYNAMIC_FORM_TABLES,
  dynamicFormSchemaVersion,
  migrateDynamicFormSchema,
} from "../../lib/sqlite";
import { sampleTable, templateInput } from "../../lib/testing";
import { openForms, q, SIGNATURE, VEHICLE } from "../support/db";

const fresh = (): DatabaseSync => {
  const db = new DatabaseSync(":memory:");
  migrateDataTables(db);
  return db;
};

describe("the module's tables", () => {
  test("are three schema steps, the first unchanged, migrated once and recorded", () => {
    const db = fresh();
    expect(DYNAMIC_FORM_SCHEMA_STEPS).toHaveLength(3);
    expect(DYNAMIC_FORM_SCHEMA_STEPS[0]).toBe(DYNAMIC_FORM_SCHEMA_SQL);
    // The step files already ran: a changed letter would leave them unlike a new file.
    expect(
      createHash("sha256").update(DYNAMIC_FORM_SCHEMA_SQL).digest("hex")
    ).toBe("7aaab11b6bc770bef4e543574ebd1431286ff2ba96302b6145105e5040da95db");
    expect(DYNAMIC_FORM_SCHEMA_VERSION).toBe(3);
    expect(dynamicFormSchemaVersion(db)).toBe(0);
    expect(migrateDynamicFormSchema(db)).toEqual({ from: 0, to: 3 });
    expect(migrateDynamicFormSchema(db)).toEqual({ from: 3, to: 3 });
    expect(dynamicFormSchemaVersion(db)).toBe(3);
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
      to: 3,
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

describe("a file made by 1.0 or 1.1", () => {
  /** A file at version 1, written by the service: answers changed, cleared, removed, noted. */
  const published = () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON");
    migrateDataTables(db);
    migrateModule(db, {
      name: "dynamicform",
      steps: DYNAMIC_FORM_SCHEMA_STEPS.slice(0, 1),
    });
    const forms = createDynamicFormService(createDataContext(db));
    const template = forms.templates.save(
      templateInput("KABUL", { targetType: "asset.object" })
    );
    const revision = forms.templates.publish(template.id, 1);
    const first = forms.responses.save(
      revision.id,
      {
        brake_noise: true,
        tyres: "worn",
        odometer: q(1_250_000_000),
        tyre_pressure: q(30_000),
        fuel: 3,
        complaint: "Ses var",
        photos: ["f-1", "f-2"],
        signature: SIGNATURE,
      },
      { target: VEHICLE, notes: { tyres: "Ön sol" } }
    );
    const done = forms.responses.complete(first.id, first.version);
    const second = forms.responses.save(
      revision.id,
      { fuel: 1, complaint: "Silinecek" },
      { target: VEHICLE }
    );
    const changed = forms.responses.save(
      revision.id,
      { fuel: 2, complaint: null },
      { id: second.id, version: second.version }
    );
    return { db, forms, template, revision, done, changed };
  };
  const answers = (db: DatabaseSync) =>
    db.prepare("SELECT * FROM dynamicform_answer ORDER BY rowid").all();
  const objects = (db: DatabaseSync) =>
    db
      .prepare(
        "SELECT type, name FROM sqlite_master WHERE name LIKE '%dynamicform%' ORDER BY name"
      )
      .all();

  test("takes the table answer with every row, revision and response as it was", () => {
    const { db, forms, template, revision, done, changed } = published();
    const before = answers(db);
    expect(before).toHaveLength(10);
    expect(before.filter((row) => row.deleted_at !== null)).toHaveLength(1);
    const others = ["template", "revision", "response"].map((name) =>
      db.prepare(`SELECT * FROM dynamicform_${name} ORDER BY id`).all()
    );
    const indexes = objects(db);

    expect(migrateDynamicFormSchema(db)).toEqual({ from: 1, to: 3 });

    expect(answers(db)).toEqual(before);
    expect(
      ["template", "revision", "response"].map((name) =>
        db.prepare(`SELECT * FROM dynamicform_${name} ORDER BY id`).all()
      )
    ).toEqual([
      ...others.slice(0, 2),
      // Answers written before stay in their rows: the column is empty.
      others[2]?.map((row) => ({ ...row, answers: null })),
    ]);
    expect(objects(db)).toEqual(indexes);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(db.prepare("PRAGMA integrity_check").get()).toEqual({
      integrity_check: "ok",
    });
    expect(forms.responses.get(done.id)).toEqual(done);
    expect(forms.responses.get(changed.id)).toEqual(changed);
    expect(forms.templates.revision(revision.id)).toEqual(revision);

    // The table field goes into a new revision; the completed response stays on its own.
    const draft = forms.templates.get(template.id)!;
    const saved = forms.templates.save({
      ...draft,
      fields: [...draft.fields, sampleTable()],
    });
    const next = forms.templates.publish(saved.id, saved.version);
    const tones = [{ tone: "7.1", gram: q(300_000), mixed: null }];
    expect(
      forms.responses.save(next.id, { tones }).answers.tones?.value
    ).toEqual(tones);
    expect(forms.responses.get(done.id)).toEqual(done);
  });

  test("keeps the answers' rules: one live answer a field, a known type, a live response", () => {
    const { db } = published();
    migrateDynamicFormSchema(db);
    const copy = (columns: string) =>
      db.exec(
        `INSERT INTO dynamicform_answer (id, created_at, updated_at, response_id, field_code, kind)
           SELECT '0193a3c4-7e21-7a3b-9c4d-0000000000ff', created_at, updated_at, ${columns}
             FROM dynamicform_answer WHERE deleted_at IS NULL LIMIT 1`
      );
    expect(() => {
      copy("response_id, field_code, kind");
    }).toThrow("UNIQUE");
    expect(() => {
      copy("response_id, 'x', 'video'");
    }).toThrow("CHECK");
    expect(() => {
      copy("id, 'x', 'table'");
    }).toThrow("FOREIGN KEY");
  });

  test("stays at its version when the step fails", () => {
    const { db } = published();
    const before = answers(db);
    db.exec("CREATE TABLE dynamicform_answer_v2 (id TEXT)");
    expect(() => migrateDynamicFormSchema(db)).toThrow("already exists");
    expect(dynamicFormSchemaVersion(db)).toBe(1);
    expect(answers(db)).toEqual(before);
  });
});
