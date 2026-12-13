# @handijitcom/domain-dynamic-form

> Formerly `@handijit/domain-dynamic-form` 0.1.1 (unpublished); see [Migrating](#migrating-from-handijitdomain-dynamic-form).

[![npm version](https://img.shields.io/npm/v/@handijitcom/domain-dynamic-form.svg)](https://www.npmjs.com/package/@handijitcom/domain-dynamic-form)
[![npm downloads](https://img.shields.io/npm/dm/@handijitcom/domain-dynamic-form.svg)](https://www.npmjs.com/package/@handijitcom/domain-dynamic-form)
[![license](https://img.shields.io/npm/l/@handijitcom/domain-dynamic-form.svg)](./LICENSE)

The form engine of Han Dijit's desktop programs (the service engine's `forms` module), in plain
TypeScript on `@handijitcom/data`'s contract layer: **templates** with a draft field list and
unchangeable **published revisions** in force from a day, **eight field types** (yes/no, choice,
number, bounded measurement, scale, text, photo, signature), **responses bound to the revision**
they were filled on, **required-field validation** a work order's completion or a
`@handijitcom/workflow` transition can require, **comparison with the previous response** about the
same record, **quick entry** that writes only the out-of-normal answers, template **selection** by
owner and target kind, and a **rule hook event** per answered field. Intake, field,
maintenance, measurement and checklist forms sit on it; it keeps no file (`domain-attachment`
keeps the photos and signatures it refers to).

- **On the data contract.** Every table is declared with its class (`defineTable`), keyed by
  UUIDv7, with `version` (the optimistic lock only; a published revision is `revision_no`), ISO
  8601 times and soft deletes, written through data's record store and journal. Numbers and
  measurements are `Qty4` (1/10 000), never a float; a template's code is unique among live
  templates by its folded key, never `COLLATE NOCASE`; names sort by `name_sort`
  (`@handijitcom/tr`'s `sortKeyTr`). No sensitive column, no encryption.
- **No dependencies.** Peers: `@handijitcom/data`, `@handijitcom/date`, `@handijitcom/decimal`,
  `@handijitcom/tr`.
- **Three entries by environment**: `@handijitcom/domain-dynamic-form` (pure: model, inputs, the
  field and answer checks, normals, validation, comparison,
  `DynamicFormError`, the sentences), `@handijitcom/domain-dynamic-form/sqlite` (tables, migration,
  the service face; no Node import of its own) and `@handijitcom/domain-dynamic-form/testing`
  (sample fields, a template input, an event log).
- **Sync-safe answers**: an answer's id is derived from its response and field code, so the same
  answer given on two nodes is one row the sync merges field by field.
- **Tested**: 103 tests, 100 % statements, branches, functions and lines, on real SQLite; the
  packed tarball installed and run in a clean project as ES module and CommonJS.

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [When to use it](#when-to-use-it)
- [Tables](#tables)
- [API reference](#api-reference)
- [Field types](#field-types)
- [Events](#events)
- [Semantics](#semantics)
- [Migrating from @handijit/domain-dynamic-form](#migrating-from-handijitdomain-dynamic-form)
- [Bundle size](#bundle-size)
- [TypeScript](#typescript)
- [FAQ and troubleshooting](#faq-and-troubleshooting)
- [Contributing](#contributing)
- [Releasing](#releasing)
- [License](#license)

## Requirements

| Entry                                      | Runs in                                 | Needs                                                                                                                                             |
| ------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@handijitcom/domain-dynamic-form`         | anywhere (main, data process, renderer) | `@handijitcom/data` ^2.0.0, `@handijitcom/decimal` ^1.0.0                                                                                         |
| `@handijitcom/domain-dynamic-form/sqlite`  | the process that owns the database      | the above, `@handijitcom/date` ^1.0.0, `@handijitcom/tr` ^1.1.0; a data context (`createDataContext`) over the program's `node:sqlite` connection |
| `@handijitcom/domain-dynamic-form/testing` | a test runner                           | the above                                                                                                                                         |

Node.js 24 or later (or Electron's utility process).

## Installation

```sh
npm install @handijitcom/domain-dynamic-form @handijitcom/data @handijitcom/date @handijitcom/decimal @handijitcom/tr
```

## Quick start

```ts
import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import { asQty4 } from "@handijitcom/decimal";
import {
  createDynamicFormService,
  migrateDynamicFormSchema,
} from "@handijitcom/domain-dynamic-form/sqlite";

const db = new DatabaseSync("firma.db");
migrateDataTables(db);
migrateDynamicFormSchema(db);
const forms = createDynamicFormService(createDataContext(db));

// The intake form of a work order type, about a vehicle.
const template = forms.templates.save({
  id: null,
  code: "KABUL",
  name: "Araç kabul formu",
  kind: "intake",
  targetType: "asset.object",
  fields: [
    {
      kind: "number",
      code: "km",
      label: "Kilometre",
      unit: "km",
      required: true,
    },
    {
      kind: "scale",
      code: "fuel",
      label: "Yakıt",
      min: 0,
      max: 4,
      minLabel: "Boş",
      maxLabel: "Dolu",
    },
    {
      kind: "yes_no",
      code: "warning_light",
      label: "Uyarı lambası yanıyor mu?",
      normal: false,
    },
    {
      kind: "signature",
      code: "signature",
      label: "Müşteri imzası",
      required: true,
    },
  ],
});
const revision = forms.templates.publish(template.id, template.version);

const response = forms.responses.save(
  revision.id,
  { km: asQty4(125_000), fuel: 2 },
  {
    owner: { type: "workorder.work_order", id: workOrderId },
    target: { type: "asset.object", id: vehicleId },
    fillNormal: true, // warning_light takes "no", its normal answer
  }
);

forms.responses.validate(response.id); // { ok: false, missing: [{ code: "signature", … }], … }
forms.responses.compare(response.id); // each field beside the vehicle's previous intake
```

For an engine's migration chain, `DYNAMIC_FORM_MODULE` (same entry) declares the module as
`@handijitcom/engine-kit`'s `defineEngineModule` takes it: `dynamicform`, layer `domain`, its tables
and steps, nothing before it but `data` and `enginekit`.

A work order's completion waits for its forms (engine servis `forms.missingRequired`):

```ts
forms.responses.missingRequired({
  type: "workorder.work_order",
  id: workOrderId,
});
// or as a @handijitcom/workflow requirement:
// requirements: { "dynamicform.answered": forms.responses.requirement }
```

## When to use it

| Need                                                                     | Use                   |
| ------------------------------------------------------------------------ | --------------------- |
| A user-defined intake, field, maintenance, measurement or checklist form | this package          |
| A React form's state and validation on one screen                        | `@handijitcom/forms`  |
| Fields the user adds to a record type (a product's colour)               | `domain-custom-field` |

## Tables

Every table but the schema row carries the common columns (`id`, `version`, `created_at`,
`updated_at`, `deleted_at`). One schema step (`DYNAMIC_FORM_SCHEMA_VERSION` 1).

| Table                  | Class     | What                                                                                                                                            |
| ---------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `dynamicform_template` | main      | Code (`code_key`), name (`name_sort`), kind, target type, owner and target kind, status, the draft field list (JSON), `parts_changes`; `search` |
| `dynamicform_revision` | ledger    | A published revision: the template's code, name and field list as published, `revision_no`, `effective_from`                                    |
| `dynamicform_response` | main      | One filling of a revision: owner and target (polymorphic), filled at and by, completed at, `parts_changes`                                      |
| `dynamicform_answer`   | main      | An answer to one field: its value by type, `normal`, `note`; id derived from (response, field code)                                             |
| `dynamicform_schema`   | auxiliary | The version of the module's tables                                                                                                              |

An answer's value column by type: yes/no `value_bool`; number and measurement `value_number`
(`Qty4`); scale `value_int`; text and a single choice `value_text`; a multiple choice, photos and a
signature `value_json`. A response's owner and target are `<package>.<entity>` references
(`workorder.work_order`, `asset.object`), so the module depends on no package that owns them.

## API reference

### Service: `createDynamicFormService(context, { onEvent?, texts?, timeZone? })`

`timeZone` (default `Europe/Istanbul`) says what "today" is for a revision's effective day.

`templates`:

| Method                                                        | Answers / does                                                                                                                                                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `save(input)`                                                 | Saves a template and its draft (`TemplateInput`; `id: null` adds, an id needs `version`)                                                                                |
| `publish(id, version, { effectiveFrom? })`                    | The draft as a new `Revision` (`revision_no` + 1), in force from the day (default today); moves the template's `version`. The latest one, unwritten, when nothing moved |
| `get(id)`, `byCode(code)`                                     | `TemplateDetail` (draft fields, latest revision, `unpublished`) or null                                                                                                 |
| `list({ kind?, status?, query? })`                            | Live templates in Turkish name order, then code                                                                                                                         |
| `setStatus(id, version, status)`                              | `active` or `passive` (a passive template takes no new responses)                                                                                                       |
| `remove(id, version)`, `restore(id, version)`                 | Soft delete and back (refused while another template holds the code)                                                                                                    |
| `revisions(id)`, `revision(revisionId)`, `latestRevision(id)` | The revisions, the latest first; one with its fields                                                                                                                    |
| `revisionInForce(id, day?)`                                   | Of the revisions in force on the day, the one in force from the latest day (then the highest no)                                                                        |
| `match({ ownerKind?, targetType?, targetKind?, kind? })`      | Active, published templates whose every restriction equals the one given; most restricted first                                                                         |

`responses`:

| Method                                                               | Answers / does                                                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `save(revisionId, answers, options?)`                                | A response bound to the revision; answers named are set (null clears), the others kept               |
| `get(id)`                                                            | `ResponseDetail` (revision, answers by code, `outOfNormal`) or null                                  |
| `list({ owner?, target?, templateId?, completed?, limit? })`         | Live responses, the latest filled first                                                              |
| `validate(id)`                                                       | `Validation`: `ok`, `missing` required fields, `issues` (`answers.<code>`)                           |
| `complete(id, version)`, `reopen(id, version, reason?)`              | Completion needs every required field; a completed response is not changed or removed until reopened |
| `remove(id, version)`, `restore(id, version)`                        | Soft delete of an open response and back                                                             |
| `previous(id)`, `compare(id)`                                        | The previous response about the same target (any revision); each field beside it, with `delta`       |
| `history({ templateId, target, fieldCode, limit? })`                 | A field's answers about one target, the latest first                                                 |
| `requirement(context)`                                               | A `@handijitcom/workflow` requirement: `true`, or the sentence of what is missing                    |
| `start({ templateId, day?, owner?, target?, filledAt?, filledBy? })` | A new response on the revision in force on the day (default today)                                   |
| `previousFor({ templateId, target, before?, limit? })`               | The responses about a target, the latest first (3 by default, at most 50)                            |
| `missingRequired(owner)`                                             | The owner's responses with required fields empty, and those fields                                   |

`save`'s options: `id` and `version` (a change), `owner`, `target`
(`{ type: "<package>.<entity>", id }`), `filledAt` (default now), `filledBy` (a user or employee
id), `notes` by code, `fillNormal`. `requirement` params: `template` (a code; at least one response
of it is then needed) and `completed: true`. The flow's subject is the responses' owner.

### Pure functions

| Function                                                     | What                                                                               |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `checkFields(input, texts?)`                                 | A field list read with defaults, and every issue under `fields.<i>.<part>`         |
| `checkAnswer(field, raw, texts?)`                            | `{ ok: true, value }` (null clears) or `{ ok: false, message }`                    |
| `answerNormal(field, value)`                                 | Within normal: `true`, `false` or `null` (no normal)                               |
| `normalValue(field)`, `normalAnswers(fields)`                | Quick entry's one normal answer per field                                          |
| `validateAnswers(fields, answers, texts?)`                   | Required-field `Validation` over answers or plain values (a screen, before saving) |
| `compareAnswers(fields, current, previous)`                  | `FieldComparison[]`                                                                |
| `isAnswered(value)`, `sameValue(a, b)`, `formatNumber(qty4)` | Helpers                                                                            |

Constants: `FIELD_KINDS`, `TEMPLATE_STATUSES`, `LIMITS`,
`CODE_PATTERN`, `REF_TYPE_PATTERN`, `NUMBER_SCALE`. Errors: `DynamicFormError` (`INVALID`,
`NOT_FOUND`, `CONFLICT`: data contract §10 codes), `isDynamicFormError`, `reviveDynamicFormError`,
`invalidFields`. Data's own refusals pass through as `DataError` (`VERSION_CONFLICT` with
`details.currentVersion`, `NOT_DELETED` for restoring a live template). Texts:
`DYNAMIC_FORM_TEXTS`, `mergeDynamicFormTexts`, `fillText`.

## Field types

| Type          | Parts (defaults)                                                                         | Answer                                    | Normal                                      |
| ------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------- |
| `yes_no`      | `normal` (null)                                                                          | `boolean`                                 | equals `normal`                             |
| `choice`      | `options` (2–100: `code`, `label`, `normal` false), `multiple` (false)                   | an option code, or a list with `multiple` | every picked option is normal (when any is) |
| `number`      | `unit`, `decimals` 0–4 (0), `min`, `max` (`Qty4`)                                        | `Qty4` within `min` … `max`               | none                                        |
| `measurement` | as a number, and `lower`, `upper` (`Qty4`, at least one)                                 | `Qty4` within `min` … `max`               | inside `lower` … `upper` (ends included)    |
| `scale`       | `min`, `max` (whole numbers, ≤ 1 000 apart), `minLabel`, `maxLabel`, `normalFrom` (null) | a whole number in `min` … `max`           | from `normalFrom` up                        |
| `text`        | `multiline` (false), `maxLength` 1–10 000 (1 000)                                        | text, trimmed                             | none                                        |
| `photo`       | `maxCount` 1–20 (10)                                                                     | distinct references (≤ 128 characters)    | none                                        |
| `signature`   | —                                                                                        | `{ ref, signer, signedAt }`               | none                                        |

Every field has `code` (`^[a-z][a-z0-9_]{0,63}$`, stable across revisions), `label`, `section`,
`help` and `required`. A number's value must fit its `decimals` (`decimals: 1` takes `12,5` as
`125000`, refuses `12,55`).

## Events

`onEvent` is told inside each write's transaction; a hook that throws undoes the write:
`dynamicform.template.saved` (`isNew`), `dynamicform.template.published` (`revisionId`,
`revisionNo`), `dynamicform.template.removed`, and `dynamicform.response.saved`, `.completed`,
`.reopened`, `.removed` (with `templateId`, `revisionId`, `owner`, `target`);
`dynamicform.response.answered` after a save that set or cleared a value (`templateCode`,
`answers`: each field's `code`, `section`, `kind`, `value`, `previous`, `normal`): the rule hooks'
event (engine servis `hook.responseAnswered`).

## Semantics

- **Revisions never change.** A response is bound to its revision's id for good; publishing a new
  revision leaves every earlier response readable with its own fields. Saving a response on
  another revision is refused; an open response started on an older revision carries on with it.
- **The optimistic lock covers the parts.** A template's revisions and a response's answers are
  its parts: a publish moves the template's `version`, and a save that changed only answers (or
  notes) moves the response's, so a copy read before is refused with `VERSION_CONFLICT` instead of
  writing over them. A save that changes nothing keeps the version.
- **Saving changes only what it names.** An answer given as null, an empty text or an empty list is
  cleared; one not named is kept. A note belongs to an answer (clearing the answer clears it; a
  note on an empty field is refused).
- **Required fields block completion, not saving**: a draft is saved half-filled; `complete`,
  `missingRequired` and `requirement` name what is missing.
- **Quick entry** (`fillNormal`) gives every still-empty field with one normal answer (a yes/no
  with its normal, a single choice with exactly one normal option) that answer; a measurement is
  always measured.
- **Out of normal is marked, not refused**: a measurement outside its band is kept with
  `normal: false` and listed in `outOfNormal`; only values outside `min` … `max` are refused.
- **The previous response** is the latest live one before it (by `filled_at`, then id) of the same
  template, any revision, about the same target; fields are matched by code, and a code whose type
  changed between revisions is not comparable. A field may be coded `constructor` like any other.
- **A revision is in force from its day.** `start` fills the revision in force on the day; a
  correction of an older revision published later (an earlier `effectiveFrom`) wins on its days.
  An unchanged draft publishes nothing, whatever day is given.
- **A stored field list this version cannot read** (a newer field type from a newer program on
  another node) is refused with "programı güncelleyin", never a crash.

## Migrating from @handijit/domain-dynamic-form

1.0.0 is 0.1.1 under the `@handijitcom` scope with the owner's decisions taken before the first
release. An archive build (with its archive peers) and this one were run side by side on 1,084,307
random calls of the pure functions and 1,100 random scenarios of 200 service calls on SQLite
(190,403 calls, ids and instants mapped); every difference is one of these:

| Before (0.1.1)                                                                                                                                                                                                | Now (1.0.0)                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `@handijit/data` ^0.9, `@handijit/decimal` ^0.1, `@handijit/tr` ^1.3                                                                                                                                          | `@handijitcom/data` ^2.0.0, `@handijitcom/date` ^1.0.0, `@handijitcom/decimal` ^1.0.0, `@handijitcom/tr` ^1.1.0 |
| Sensitive templates (`sensitive` on templates, revisions and the answered event), `dynamicform_sealed_answer` encrypted with the file's cipher                                                                | Removed (no sensitive data, no encryption, D32): every answer is a `dynamicform_answer` row                     |
| `responses.seal`, `verifySeal`, `revise`; `Seal`, `SealCheck`, `SealOptions`; the response's seal and correction fields and columns; `.sealed`, `.revised` events                                             | Removed (engine servis Ek A: "Form mühürleme ve düzeltme sürümü")                                               |
| `responses.trail`, `answeredBy`; `ResponseTrail`, `TrailInput`, `TrailItem`, `TrailSection`, `TrailChange`; `answered_by`, `answered_at`                                                                      | Removed (engine servis Ek A, E16: the expertise "who, when")                                                    |
| Measurement maps (`measureMaps`, `dynamicform_measure_map`), `responses.importMeasurements`, `checkMeasureRows`, `readMeasurements`, `MEASURE_FORMATS`, `DECIMAL_MARKS` and their types, sentences and events | Removed (engine servis Ek A: no measuring device in this version); the measurement field stays                  |
| `DYNAMIC_FORM_SCHEMA_V1_SQL`, `DYNAMIC_FORM_SCHEMA_V2_SQL`, two steps                                                                                                                                         | `DYNAMIC_FORM_SCHEMA_SQL`, one step                                                                             |
| `answerId(responseId, code, sealed)`                                                                                                                                                                          | `answerId(responseId, code)` (the same id as before for a plain answer)                                         |
| `effectiveFrom: string \| null` (NULL for 0.1.0 revisions)                                                                                                                                                    | `effectiveFrom: string`, `effective_from NOT NULL`                                                              |
| `LIMITS.reason`; the seal, correction, trail and cipher sentences                                                                                                                                             | Removed                                                                                                         |
| Example types `nesne.object`, `isemri.work_order`; Turkish `specName`s                                                                                                                                        | `asset.object`, `workorder.work_order`; no `specName`                                                           |
| Lists sorted with `compareTurkish` in JavaScript                                                                                                                                                              | `name_sort` (`sortKeyTr`) on templates; the same order                                                          |
| A publish, or a save that changed only answers, keeps the `version`                                                                                                                                           | It moves the `version` (`parts_changes`); a stale copy is refused                                               |
| A field coded `constructor` reads `Object` when unanswered: completion passes with it empty, quick entry skips it, compare marks it not comparable                                                            | Read as any other code                                                                                          |
| `fillText("{constructor}")` writes `Object`'s source                                                                                                                                                          | Only the values' own fields fill a mark                                                                         |
| `program-tools verify contract`                                                                                                                                                                               | The package's own tests                                                                                         |

## Bundle size

| File                | Raw      | Gzip     | Brotli   | Gzip budget |
| ------------------- | -------- | -------- | -------- | ----------- |
| `build/index.mjs`   | 33.74 kB | 9.24 kB  | 8.20 kB  | 10.00 kB    |
| `build/sqlite.mjs`  | 53.62 kB | 12.39 kB | 10.70 kB | 13.50 kB    |
| `build/testing.mjs` | 2.25 kB  | 0.91 kB  | 0.80 kB  | 1.20 kB     |

| Entry       | ESM                 | CommonJS            | Types                                       |
| ----------- | ------------------- | ------------------- | ------------------------------------------- |
| `.`         | `build/index.mjs`   | `build/index.cjs`   | `build/index.d.mts`, `build/index.d.ts`     |
| `./sqlite`  | `build/sqlite.mjs`  | `build/sqlite.cjs`  | `build/sqlite.d.mts`, `build/sqlite.d.ts`   |
| `./testing` | `build/testing.mjs` | `build/testing.cjs` | `build/testing.d.mts`, `build/testing.d.ts` |

## TypeScript

Every model, input and event type is exported from the pure entry; ids are `@handijitcom/data`'s
branded `Id<"dynamicform.template">` and kin (`TemplateId`, `RevisionId`, `ResponseId`). `FormRequirementContext` is structurally `@handijitcom/workflow`'s
`RequirementContext`, so `responses.requirement` fits its `requirements` without a dependency
between the two. The other entries import the pure one by its published name, so a program holds
one `DynamicFormError` class whichever entry threw.

## FAQ and troubleshooting

- **`VERSION_CONFLICT`**: the template or response (or one of its answers or revisions) changed
  elsewhere; read it again and repeat.
- **A publish answered the old revision**: nothing moved since; `unpublished` on the template tells
  whether a publish would make a new one.
- **"Bu form sürümü programın bu sürümünde okunamıyor."**: a newer program wrote a field type this
  one does not know; update the program.

## Contributing

```sh
npm install
npm run verify
```

`verify` runs lint (with Prettier), the architecture rules, type checks, the tests with 100 %
coverage, the build, the build checks (each entry imports only what its process can load, ES
modules and CommonJS export the same names), the size budget, publint, attw and the tarball smoke
test.

## Releasing

Add the version's section to `CHANGELOG.md`, raise the version in `package.json`, push to
`master`: the publish workflow verifies, publishes with provenance, tags `v<version>` and creates
the GitHub Release. A version already on npm is skipped.

## License

MIT © Han Dijit
