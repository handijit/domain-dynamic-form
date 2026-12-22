import { createTableRegistry } from "@handijitcom/data";
import {
  createUndoStack,
  exportDataArchive,
  purgeRecord,
  readDataArchive,
} from "@handijitcom/data/sqlite";
import { describe, expect, test } from "vitest";

import {
  createDynamicFormService,
  DYNAMIC_FORM_TABLES,
} from "../../lib/sqlite";
import { sampleTable, templateInput } from "../../lib/testing";
import { openForms, q, SIGNATURE, VEHICLE } from "../support/db";

/** A response of every kind of field, kept in its own row. */
const written = () => {
  const opened = openForms({ answersTogether: true });
  const input = templateInput("KABUL", { targetType: "asset.object" });
  const template = opened.forms.templates.save({
    ...input,
    fields: [...input.fields, sampleTable()],
  });
  const revision = opened.forms.templates.publish(template.id, 1);
  const answers = {
    brake_noise: true,
    tyres: "worn",
    odometer: q(1_250_000_000),
    tyre_pressure: q(30_000),
    fuel: 3,
    complaint: "Gizlicümle bir",
    photos: ["f-1", "f-2"],
    signature: SIGNATURE,
    tones: [{ tone: "7.1", gram: q(300_000), mixed: null }],
  };
  const options = { target: VEHICLE, notes: { tyres: "Ön sol" } };
  return { ...opened, revision, answers, options };
};

describe("answers kept in the response's own row", () => {
  test("read as those kept in rows, and take no row of their own", () => {
    const { db, data, forms, revision, answers, options } = written();
    const own = forms.responses.save(revision.id, answers, options);
    expect(
      db.prepare("SELECT count(*) AS n FROM dynamicform_answer").get()
    ).toEqual({ n: 0 });
    const inRows = createDynamicFormService(data).responses.save(
      revision.id,
      answers,
      options
    );
    expect(
      db.prepare("SELECT count(*) AS n FROM dynamicform_answer").get()
    ).toEqual({ n: 9 });
    expect(own.answers).toEqual(inRows.answers);
    expect(own.outOfNormal).toEqual(inRows.outOfNormal);
    // Either service reads and goes on with both, each where it was first written.
    for (const { id, version } of [own, inRows]) {
      const changed = forms.responses.save(
        revision.id,
        { fuel: 1, complaint: null },
        { id, version }
      );
      expect(changed.answers.fuel?.value).toBe(1);
      expect(changed.answers.complaint).toBeUndefined();
      expect(createDynamicFormService(data).responses.get(id)).toEqual(changed);
    }
    expect(
      db
        .prepare(
          "SELECT answers IS NULL AS n FROM dynamicform_response ORDER BY id"
        )
        .all()
    ).toEqual([{ n: 0 }, { n: 1 }]);
  });

  test("refuse a copy read before, and a completed one", () => {
    const { forms, revision, answers, options } = written();
    const first = forms.responses.save(revision.id, answers, options);
    const same = { id: first.id, version: first.version };
    const other = forms.responses.save(revision.id, { fuel: 1 }, same);
    expect(() =>
      forms.responses.save(revision.id, { complaint: "Eski kopya" }, same)
    ).toThrow(expect.objectContaining({ code: "VERSION_CONFLICT" }));
    expect(forms.responses.get(first.id)).toEqual(other);
    const done = forms.responses.complete(first.id, other.version);
    expect(() =>
      forms.responses.save(
        revision.id,
        { fuel: 2 },
        { id: done.id, version: done.version }
      )
    ).toThrow(expect.objectContaining({ code: "CONFLICT" }));
    expect(forms.responses.get(first.id)).toEqual(done);
  });

  test("go back with the user's own undo", () => {
    const { data, forms, revision, answers, options } = written();
    const undo = createUndoStack(data, {
      tables: createTableRegistry(...Object.values(DYNAMIC_FORM_TABLES)),
    });
    const first = forms.responses.save(revision.id, answers, options);
    undo.track("Form dolduruldu", () =>
      forms.responses.save(
        revision.id,
        { complaint: "Başka", fuel: null },
        { id: first.id, version: first.version }
      )
    );
    undo.undo();
    expect(forms.responses.get(first.id)?.answers).toEqual(first.answers);
  });

  test("go whole when the response is destroyed, and are in the archive until then", () => {
    const { db, data, forms, revision, answers, options } = written();
    const first = forms.responses.save(revision.id, answers, options);
    const second = forms.responses.save(
      revision.id,
      { complaint: "Gizlicümle iki" },
      { id: first.id, version: first.version }
    );
    forms.responses.complete(first.id, second.version);
    const registry = createTableRegistry(...Object.values(DYNAMIC_FORM_TABLES));
    const archive = () =>
      JSON.stringify(readDataArchive(exportDataArchive(data, registry)).rows);
    const journal = () =>
      JSON.stringify(db.prepare("SELECT changes FROM data_journal").all());
    expect(archive()).toContain("Gizlicümle iki");
    expect(journal()).toContain("Gizlicümle bir");
    purgeRecord(data, { table: DYNAMIC_FORM_TABLES.response, id: first.id });
    expect(archive()).not.toContain("Gizlicümle");
    expect(journal()).not.toContain("Gizlicümle");
    expect(data.journal.verify()).toMatchObject({ ok: true });
  });
});
