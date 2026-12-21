#!/bin/sh
# The gate measures the source; this measures the tarball a consumer installs. It packs the built
# package, installs the tarball into an empty project with its peers, and loads every entry by
# its published name as an ES module and as CommonJS, then runs real work through each: a field
# check, a migrated file with a template published, a response filled, compared and completed,
# the test helpers, and a form and a response drawn on the server. Run it after `npm run build`.
# Network access is needed for the peers.
set -e

ROOT="$(pwd)"
TARBALL="$ROOT/$(npm pack --silent | tail -n 1)"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"; rm -f "$TARBALL"' EXIT
cd "$WORK"
npm init -y >/dev/null
npx --prefix "$ROOT" handijit-smoke-install "$ROOT" --tarball "$TARBALL" @handijitcom/app-kit \
  @handijitcom/data @handijitcom/date @handijitcom/decimal @handijitcom/engine-kit \
  @handijitcom/tr @handijitcom/ui react react-dom react-bootstrap-icons

test -f node_modules/@handijitcom/domain-dynamic-form/build/styles.css

cat > esm.mjs <<'JS'
import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import { checkAnswer, checkFields, formChannels, formTemplateRecord, isDynamicFormError } from "@handijitcom/domain-dynamic-form";
import { createDynamicFormService, formOps, formTemplateService, migrateDynamicFormSchema } from "@handijitcom/domain-dynamic-form/sqlite";
import { createEventLog, sampleTable, templateInput } from "@handijitcom/domain-dynamic-form/testing";

const { fields, issues } = checkFields([{ kind: "number", code: "km", label: "Kilometre", min: 0 }]);
if (issues.length !== 0 || checkAnswer(fields[0], -10_000).ok)
  throw new Error("ESM: the pure entry is broken");

const db = new DatabaseSync(":memory:");
migrateDataTables(db);
migrateDynamicFormSchema(db);
const log = createEventLog();
const forms = createDynamicFormService(createDataContext(db), { onEvent: log.onEvent });
const template = forms.templates.save(templateInput("KABUL", { name: "Araç kabul" }));
const revision = forms.templates.publish(template.id, template.version);
const target = { type: "asset.object", id: "0193a3c4-7e21-7a3b-9c4d-0000000000c1" };
const first = forms.responses.save(revision.id, { odometer: 1_000_000 }, { target, filledAt: "2026-11-01T08:00:00.000Z" });
const second = forms.responses.save(revision.id, {}, { target, fillNormal: true });
let refused;
try {
  forms.responses.complete(second.id, second.version);
} catch (error) {
  refused = error;
}
const typed = forms.responses.save(revision.id, { odometer: 1_250_000_000 }, { id: second.id, version: second.version });
if (
  !isDynamicFormError(refused) ||
  typed.version !== second.version + 1 ||
  forms.responses.compare(second.id).previousId !== first.id ||
  second.answers.brake_noise?.value !== false ||
  log.of("dynamicform.template.published").length !== 1 ||
  forms.templates.list({ query: "arac" })[0]?.id !== template.id
)
  throw new Error("ESM: the sqlite and testing entries are broken");

const record = formTemplateRecord({ kinds: [{ value: "intake", label: "Kabul" }] });
const service = formTemplateService(forms, { targetType: "asset.object" });
const work = (_label, run) => run();
const ops = formOps(
  { isModuleOn: () => true, track: work, transaction: (run) => run() },
  forms,
  { targetType: "asset.object" }
);
const channels = formChannels();
const tones = ops[channels.saveFields]({ code: "RENK", name: "Renk", kind: "intake", fields: [sampleTable()] });
ops[channels.publish]({ id: tones.value.id, version: tones.value.version });
const card = ops[channels.start]({ template: tones.value.id, owner: target, target });
const answered = ops[channels.answer]({ id: card.value, version: 1, values: { tones: [{ tone: "7.1", gram: 300_000 }] } });
const next = ops[channels.prefill]({ template: tones.value.id, target: target.id });
if (
  record.channel !== "forms.template" ||
  service.get(template.id)?.name !== "Araç kabul" ||
  !answered.ok ||
  next.value.answers.tones[0].tone !== "7.1"
)
  throw new Error("ESM: the engine bridge is broken");
db.close();
console.log("@handijitcom/domain-dynamic-form and its /sqlite, /testing entries: ESM OK");
JS

cat > cjs.cjs <<'JS'
const { DatabaseSync } = require("node:sqlite");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { createDataContext, migrateDataTables } = require("@handijitcom/data/sqlite");
const { DynamicFormError, validateAnswers, checkFields } = require("@handijitcom/domain-dynamic-form");
const { createDynamicFormService, migrateDynamicFormSchema, DYNAMIC_FORM_SCHEMA_VERSION } = require("@handijitcom/domain-dynamic-form/sqlite");
const { FormAnswers, FormFill, useFormFill } = require("@handijitcom/domain-dynamic-form/react");
const { sampleFields, templateInput } = require("@handijitcom/domain-dynamic-form/testing");

const { fields } = checkFields(sampleFields());
if (validateAnswers(fields, {}).ok || new DynamicFormError("x", "INVALID").name !== "DynamicFormError")
  throw new Error("CJS: the pure entry is broken");
const db = new DatabaseSync(":memory:");
migrateDataTables(db);
if (migrateDynamicFormSchema(db).to !== DYNAMIC_FORM_SCHEMA_VERSION) throw new Error("CJS: the sqlite entry is broken");
const forms = createDynamicFormService(createDataContext(db));
const template = forms.templates.save(templateInput("A"));
const revision = forms.templates.publish(template.id, 1);
const response = forms.responses.start({ templateId: template.id });
if (response.revisionId !== revision.id || forms.templates.get(template.id).version !== 2)
  throw new Error("CJS: the sqlite and testing entries are broken");
const Fill = () => createElement(FormFill, { form: useFormFill({ fields }) });
const answers = { km: { fieldCode: "km", kind: "number", value: 1250000, normal: null, note: "" } };
const km = checkFields([{ kind: "number", code: "km", label: "Kilometre", unit: "km" }]).fields;
if (
  !renderToStaticMarkup(createElement(Fill)).includes(fields[0].label) ||
  !renderToStaticMarkup(createElement(FormAnswers, { fields: km, answers })).includes("125 km")
)
  throw new Error("CJS: the react entry is broken");
console.log("@handijitcom/domain-dynamic-form and its /sqlite, /react, /testing entries: CJS OK");
JS

node esm.mjs
node cjs.cjs
