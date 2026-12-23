# @handijitcom/domain-dynamic-form

> Formerly `@handijit/domain-dynamic-form` 0.1.1 (unpublished); see [Migrating](#migrating-from-handijitdomain-dynamic-form).

[![npm version](https://img.shields.io/npm/v/@handijitcom/domain-dynamic-form.svg)](https://www.npmjs.com/package/@handijitcom/domain-dynamic-form)
[![npm downloads](https://img.shields.io/npm/dm/@handijitcom/domain-dynamic-form.svg)](https://www.npmjs.com/package/@handijitcom/domain-dynamic-form)
[![license](https://img.shields.io/npm/l/@handijitcom/domain-dynamic-form.svg)](./LICENSE)

The form engine of Han Dijit's desktop programs (the service engine's `forms` module), in plain
TypeScript on `@handijitcom/data`'s contract layer: **templates** with a draft field list and
unchangeable **published revisions** in force from a day, **nine field types** (yes/no, choice,
number, bounded measurement, scale, text, photo, signature, a table of rows), **responses bound to the revision**
they were filled on, **required-field validation** a work order's completion or a
`@handijitcom/workflow` transition can require, **comparison with the previous response** about the
same record, **prefilling** from it, **quick entry** that writes only the out-of-normal answers,
**printout data**, the **template record and the operations** of an engine, template **selection** by
owner and target kind, a **rule hook event** per answered field, and the **React screens** that fill,
read and compare a form. Intake, field,
maintenance, measurement and checklist forms sit on it; it keeps no file (`domain-attachment`
keeps the photos and signatures it refers to).

- **On the data contract.** Every table is declared with its class (`defineTable`), keyed by
  UUIDv7, with `version` (the optimistic lock only; a published revision is `revision_no`), ISO
  8601 times and soft deletes, written through data's record store and journal. Numbers and
  measurements are `Qty4` (1/10 000), never a float; a template's code is unique among live
  templates by its folded key, never `COLLATE NOCASE`; names sort by `name_sort`
  (`@handijitcom/tr`'s `sortKeyTr`). No sensitive column, no encryption.
- **No dependencies.** Peers: `@handijitcom/data`, `@handijitcom/date`, `@handijitcom/decimal`,
  `@handijitcom/engine-kit`, `@handijitcom/tr`; for the screens `@handijitcom/ui`,
  `@handijitcom/app-kit`, `react`, `react-bootstrap-icons`.
- **Four entries by environment**: `@handijitcom/domain-dynamic-form` (pure: model, inputs, the
  field and answer checks, normals, validation, comparison, prefilling, printout data, the template
  record,
  `DynamicFormError`, the sentences), `@handijitcom/domain-dynamic-form/sqlite` (tables, migration,
  the service face, the engine bridge; no Node import of its own), `@handijitcom/domain-dynamic-form/react`
  (filling a form, reading and comparing responses) and `@handijitcom/domain-dynamic-form/testing`
  (sample fields, a template input, an event log).
- **Sync-safe answers**: an answer's id is derived from its response and field code, so the same
  answer given on two nodes is one row the sync merges field by field.
- **Tested**: 183 tests, 100 % statements, branches, functions and lines, on real SQLite, the
  screens scanned by axe; the
  packed tarball installed and run in a clean project as ES module and CommonJS.

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [When to use it](#when-to-use-it)
- [Tables](#tables)
- [API reference](#api-reference)
- [Screens](#screens)
- [Field types](#field-types)
- [Events](#events)
- [Semantics](#semantics)
- [Migrating from @handijit/domain-dynamic-form](#migrating-from-handijitdomain-dynamic-form)
- [Bundle size](#bundle-size)
- [TypeScript](#typescript)
- [FAQ and troubleshooting](#faq-and-troubleshooting)
- [Merged cards](#merged-cards)
- [Contributing](#contributing)
- [Releasing](#releasing)
- [License](#license)

## Requirements

| Entry                                         | Runs in                                 | Needs                                                                                                                                             |
| --------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@handijitcom/domain-dynamic-form`            | anywhere (main, data process, renderer) | `@handijitcom/data` ^2.6.0, `@handijitcom/decimal` ^1.0.0, `@handijitcom/engine-kit` ^2.1.0                                                       |
| `@handijitcom/domain-dynamic-form/sqlite`     | the process that owns the database      | the above, `@handijitcom/date` ^1.0.0, `@handijitcom/tr` ^1.1.0; a data context (`createDataContext`) over the program's `node:sqlite` connection |
| `@handijitcom/domain-dynamic-form/react`      | a renderer                              | the pure entry's, `@handijitcom/ui` ^4.14.0, `@handijitcom/app-kit` ^7.1.0 or ^8, `react` ^19, `react-bootstrap-icons` ≥ 1.11                     |
| `@handijitcom/domain-dynamic-form/styles.css` | a renderer                              | after `@handijitcom/ui/styles.css` and `@handijitcom/app-kit/styles.css`                                                                          |
| `@handijitcom/domain-dynamic-form/testing`    | a test runner                           | the above                                                                                                                                         |

Node.js 24 or later (or Electron's utility process).

## Installation

```sh
npm install @handijitcom/domain-dynamic-form @handijitcom/data @handijitcom/date @handijitcom/decimal @handijitcom/engine-kit @handijitcom/tr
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

### A table, prefilled from the last time

A colour card: its tones are rows, and the next card starts as the last one was.

```ts
const card = forms.templates.save({
  id: null,
  code: "RENK",
  name: "Renk kartı",
  kind: "color",
  targetType: "party.contact",
  fields: [
    { kind: "text", code: "brand", label: "Marka" },
    {
      kind: "table",
      code: "tones",
      label: "Tonlar",
      required: true,
      columns: [
        { kind: "text", code: "tone", label: "Ton no", required: true },
        { kind: "number", code: "gram", label: "Gram", unit: "g" },
      ],
    },
  ],
});
const revision = forms.templates.publish(card.id, card.version);

// Nothing is written: the screen shows the answers and saves what the user leaves.
const { answers, from, skipped } = forms.responses.prefill({
  templateId: card.id,
  target: client,
});
const saved = forms.responses.save(
  revision.id,
  { ...answers, tones: [{ tone: "7.1", gram: asQty4(400_000) }] },
  { target: client }
);

// Each tone beside the last card's: "same", "changed" (30 g → 40 g), "added", "removed".
forms.responses.compare(saved.id).fields.find((f) => f.code === "tones")?.rows;
// What a printout lists, the table with its columns and rows in words.
printAnswers(saved.revision.fields, saved.answers);
```

### In an engine

The template record and the form operations an engine declares, with its own kinds, words and
target type:

```ts
// shared: the record and the channels
const FORM_TEMPLATE = formTemplateRecord({
  kinds: [{ value: "intake", label: "Kabul" }],
  targetKind: { field: "object_type", label: { term: "objectType" } },
  ownerKind: { field: "work_order_type", label: "İş emri türü" },
});
engineChannels({ records: [FORM_TEMPLATE], operations: formOperations() });

// the data process: the record's service and the operations
const service = formTemplateService(forms, {
  targetType: "asset.object",
  targetKindField: "object_type",
  ownerKindField: "work_order_type",
});
const ops = {
  ...serviceRecordOps(FORM_TEMPLATE, service, { track }),
  ...formOps(world, forms, {
    targetType: "asset.object",
    maxFields: { measurement: 7 },
  }),
};
```

## When to use it

| Need                                                                     | Use                   |
| ------------------------------------------------------------------------ | --------------------- |
| A user-defined intake, field, maintenance, measurement or checklist form | this package          |
| A React form's state and validation on one screen                        | `@handijitcom/forms`  |
| Fields the user adds to a record type (a product's colour)               | `domain-custom-field` |

## Tables

Every table but the schema row carries the common columns (`id`, `version`, `created_at`,
`updated_at`, `deleted_at`). Two schema steps (`DYNAMIC_FORM_SCHEMA_VERSION` 2); the second lets an
answer be a table's and carries every row of an earlier file over as it is.

| Table                  | Class     | What                                                                                                                                            |
| ---------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `dynamicform_template` | main      | Code (`code_key`), name (`name_sort`), kind, target type, owner and target kind, status, the draft field list (JSON), `parts_changes`; `search` |
| `dynamicform_revision` | ledger    | A published revision: the template's code, name and field list as published, `revision_no`, `effective_from`                                    |
| `dynamicform_response` | main      | One filling of a revision: owner and target (polymorphic), filled at and by, completed at, `parts_changes`, `answers`                           |
| `dynamicform_answer`   | main      | An answer to one field: its value by type, `normal`, `note`; id derived from (response, field code)                                             |
| `dynamicform_schema`   | auxiliary | The version of the module's tables                                                                                                              |

An answer's value column by type: yes/no `value_bool`; number and measurement `value_number`
(`Qty4`); scale `value_int`; text and a single choice `value_text`; a multiple choice, photos, a
signature and a table `value_json`. A response's owner and target are `<package>.<entity>` references
(`workorder.work_order`, `asset.object`), so the module depends on no package that owns them.

## API reference

### Service: `createDynamicFormService(context, { onEvent?, texts?, timeZone?, answersTogether? })`

`answersTogether` (default false) keeps a new response's answers in the `answers` column of its own row,
`{"<code>": [value, note?]}`, instead of a `dynamicform_answer` row each; the kind and the normal mark
come from the revision. The service reads both, and a response goes on where it was first written. SQL of a
program's own over `dynamicform_answer` finds nothing of such a response: turn it on only in a program that reads
answers through the service.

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

| Method                                                                             | Answers / does                                                                                                                             |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `save(revisionId, answers, options?)`                                              | A response bound to the revision; answers named are set (null clears), the others kept                                                     |
| `get(id)`                                                                          | `ResponseDetail` (revision, answers by code, `outOfNormal`) or null                                                                        |
| `list({ owner?, target?, templateId?, completed?, limit?, offset? })`              | Live responses, the latest filled first                                                                                                    |
| `validate(id)`                                                                     | `Validation`: `ok`, `missing` required fields, `issues` (`answers.<code>`)                                                                 |
| `complete(id, version)`, `reopen(id, version, reason?)`                            | Completion needs every required field; a completed response is not changed or removed until reopened                                       |
| `remove(id, version)`, `restore(id, version)`                                      | Soft delete of an open response and back                                                                                                   |
| `previous(id)`, `compare(id)`                                                      | The previous response about the same target (any revision); each field beside it, with `delta`                                             |
| `history({ templateId, target, fieldCode, limit? })`                               | A field's answers about one target, the latest first                                                                                       |
| `requirement(context)`                                                             | A `@handijitcom/workflow` requirement: `true`, or the sentence of what is missing                                                          |
| `start({ templateId, day?, owner?, target?, filledAt?, filledBy?, prefillFrom? })` | A new response on the revision in force on the day (default today), empty or with an earlier one's answers (`"previous"` or a response id) |
| `prefill({ templateId, target?, from?, day?, filledAt? })`                         | What a new response would start with: the revision in force, an earlier response's `answers`, `skipped`; writes nothing                    |
| `previousFor({ templateId, target, before?, limit? })`                             | The responses about a target, the latest first (3 by default, at most 50)                                                                  |
| `missingRequired(owner)`                                                           | The owner's responses with required fields empty, and those fields                                                                         |

`save`'s options: `id` and `version` (a change), `owner`, `target`
(`{ type: "<package>.<entity>", id }`), `filledAt` (default now), `filledBy` (a user or employee
id), `notes` by code, `fillNormal`. `requirement` params: `template` (a code; at least one response
of it is then needed) and `completed: true`. The flow's subject is the responses' owner.

### Engine bridge (`/sqlite`)

`formTemplateService(forms, { targetType, ownerKindField?, targetKindField?, kinds? })` is the
`RecordService` behind `formTemplateRecord`: it saves the code, the name and the kinds and leaves
the fields, the description, the status and the target type as they are. `kinds` serves only those
kinds (an engine with a record per kind).

`formOps(world, forms, { targetType, module?, channel?, maxFields?, now?, texts? })` answers, over
engine-kit's `operationTable` (`forms` is the prefix, `channel` changes it):

| Channel                      | Input → value                                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `forms.template.publish`     | `{ id, version, effectiveFrom? }` → the revision's number                                                                  |
| `forms.template.fields.get`  | `{ id }` → `{ id, version, fields }`                                                                                       |
| `forms.template.fields.save` | `{ id, version, fields }`, or a new template's `{ code, name, kind, ownerKind?, targetKind?, fields }` → `{ id, version }` |
| `forms.template.match`       | `{ kind, ownerKind?, targetKind? }` → `{ template, name, fields }` with each `normalAnswer`, or null                       |
| `forms.response.start`       | `{ owner, template?, kind?, ownerKind?, targetKind?, target?, prefillFrom? }` → the response's id                          |
| `forms.response.answer`      | `{ id, version, values }` → `{ version, outOfNormal }`; every other field takes its normal answer                          |
| `forms.response.previous`    | `{ template, target, limit? }` → `{ id, filledAt, fields, answers }[]`, the latest first; `fields` are its own revision's  |
| `forms.response.prefill`     | `{ template, target?, from?, day? }` → `{ revision, fields, from, answers, skipped }`                                      |

### Pure functions

| Function                                                     | What                                                                                |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `checkFields(input, texts?)`                                 | A field list read with defaults, and every issue under `fields.<i>.<part>`          |
| `checkAnswer(field, raw, texts?)`                            | `{ ok: true, value }` (null clears) or `{ ok: false, message }`                     |
| `answerNormal(field, value)`                                 | Within normal: `true`, `false` or `null` (no normal)                                |
| `normalValue(field)`, `normalAnswers(fields)`                | Quick entry's one normal answer per field                                           |
| `validateAnswers(fields, answers, texts?)`                   | Required-field `Validation` over answers or plain values (a screen, before saving)  |
| `compareAnswers(fields, current, previous, previousFields?)` | `FieldComparison[]`; a table's `rows` one by one                                    |
| `isAnswered(value)`, `sameValue(a, b)`, `formatNumber(qty4)` | Helpers                                                                             |
| `prefillAnswers(fields, previous, previousFields?)`          | `{ answers, skipped }` for a new response from an earlier one's answers             |
| `printAnswers(fields, answers, texts?)`                      | `PrintedAnswer[]` for a printout: label, value in words, a table's columns and rows |
| `answerText(field, value, texts?)`                           | One answer in words                                                                 |
| `normalText(field, texts?)`                                  | A field's normal in words ("8 – 12 mm"), empty without one                          |
| `formTemplateRecord({ kinds, ownerKind?, targetKind?, … })`  | The template as engine-kit's `RecordDefinition`                                     |
| `formChannels(prefix?)`, `formOperations(prefix?)`           | The channels of `formOps`, and each one's access for `engineChannels`               |

Constants: `FIELD_KINDS`, `COLUMN_KINDS`, `TEMPLATE_STATUSES`, `LIMITS`,
`CODE_PATTERN`, `REF_TYPE_PATTERN`, `NUMBER_SCALE`. Errors: `DynamicFormError` (`INVALID`,
`NOT_FOUND`, `CONFLICT`: data contract §10 codes), `isDynamicFormError`, `reviveDynamicFormError`,
`invalidFields`. Data's own refusals pass through as `DataError` (`VERSION_CONFLICT` with
`details.currentVersion`, `NOT_DELETED` for restoring a live template). Texts:
`DYNAMIC_FORM_TEXTS`, `mergeDynamicFormTexts`, `fillText`.

## Screens

`@handijitcom/domain-dynamic-form/react`, on `@handijitcom/ui` and app-kit. The screens know no
channel: the program reads and saves, and hands over the fields and the answers.

```tsx
import {
  AnswerComparison,
  FormAnswers,
  FormFillDialog,
} from "@handijitcom/domain-dynamic-form/react";
import "@handijitcom/domain-dynamic-form/styles.css";

// `past`: what `forms.response.previous` answers, the latest first.
<FormFillDialog
  title="Renk kartı"
  fields={fields}
  previous={past[0] ?? null}
  ports={{
    signature: ({ id, field, value, onChange, error }) => (
      <MySignature
        id={id}
        label={field.label}
        value={value}
        onChange={onChange}
        error={error}
      />
    ),
  }}
  onSave={async (values) => {
    await saveCard(values); // `forms.response.answer`'s `values`; throw its ServiceError
    close();
  }}
  onClose={close}
/>;

<FormAnswers fields={past[0].fields} answers={past[0].answers} />;
<AnswerComparison responses={past.slice(0, 3)} label="Son üç kart" />;
```

A form of more than seven fields sits on a page:

```tsx
const form = useFormFill({ fields, previous, start: "previous" });
const save = () => {
  const values = form.check(); // null: every refusal is under its field, the focus on the first
  if (values !== null) void send(values);
};
return <FormFill form={form} ports={ports} isDisabled={isSaving} />;
```

| Export                                                                                            | What                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useFormFill({ fields, answers?, previous?, start? })`                                            | A form's state: `values`, `errors` by path, `isDirty`, `changes` (what differs from the carried answers), `takePrevious`, `undoPrevious`, `check({ isComplete? })`, `applyIssues(issues)`. `start`: `empty`, `normal`, `previous` |
| `FormFill({ form, ports?, isDisabled? })`                                                         | The fields under their sections, the "Aynısını kullan" line, each change since the previous response beside its field                                                                                                             |
| `FormFillDialog({ …options, title, onSave, onClose, isComplete?, ports?, sayError?, children? })` | The same in ui's `FormDialog`; `children(form)` stands under the fields (a reason for the changes)                                                                                                                                |
| `FormFieldsEditor({ fields, onSave, footer?, sayError? })`                                        | A template's draft fields as a list: added, changed, ordered, taken off, each saved at once (`onSave` takes the whole list)                                                                                                       |
| `FormFieldDialog({ field, fields, onSave, onClose, sayError? })`                                  | One field: its words, its type and what the type needs. A saved one keeps its type and its code (`fieldCode` makes a new one's)                                                                                                   |
| `FormAnswers({ fields, answers, ports?, isEmptyShown? })`                                         | One response, read only; out of normal is marked                                                                                                                                                                                  |
| `AnswerComparison({ responses, titleOf?, ports?, label? })`                                       | Responses side by side on app-kit's `Comparison`, the latest first                                                                                                                                                                |
| `DynamicFormTextsProvider`, `useDynamicFormTexts`                                                 | The words of every screen below (`DYNAMIC_FORM_TEXTS`'s `fill`, `view`, `editor` and the others)                                                                                                                                  |

- **Photo and signature are ports.** The program draws the control and keeps the file; the value is
  the reference (`string[]`, `{ ref, signer, signedAt }`). Without a port the field says it cannot be
  given on this screen, and a required one still stops the save.
- **An unanswered yes/no stays unanswered**, never "Hayır".
- **A table's keyboard**: Enter goes to the cell below and, on a last row that is not blank, adds one; Tab walks the
  cells and the row's delete button. Blank rows are not saved. A refusal stands in its own cell.
- **What is shown is what is saved**: `check` answers every field, null for one left empty, so the
  quick entry of `forms.response.answer` adds nothing unseen; `start: "normal"` shows the normal
  answers beforehand.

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
| `table`       | `columns` (1–20), `maxRows` 1–200 (50)                                                   | rows, each `{ <column>: value or null }`  | no cell is out of its column's normal       |

Every field has `code` (`^[a-z][a-z0-9_]{0,63}$`, stable across revisions), `label`, `section`,
`help` and `required`. A number's value must fit its `decimals` (`decimals: 1` takes `12,5` as
`125000`, refuses `12,55`).

A table's column is a field of one of the first six types with the same parts (no section); its
`required` asks for the cell in every row. A row keeps every column, an empty cell as null; a blank
row is dropped. The first column names a row: `compareAnswers` pairs the rows of two answers by it.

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
- **A table is checked by the cell.** A refused cell is named `answers.<code>.<row>.<column>` (rows
  from 0), its sentence begins with the row ("2. satır: …"). An empty required cell is kept in a
  draft and stops completion, whether the table itself is required or not.
- **Prefilling carries what still fits**: an answer whose field has the same type and still takes
  the value, a table cell by cell. A photo, a signature and a note are never carried over; `skipped`
  names every field not carried whole. A response is only filled from one of the same template and,
  when both name a target, about the same record. The earlier response is never touched.
- **A revision is in force from its day.** `start` fills the revision in force on the day; a
  correction of an older revision published later (an earlier `effectiveFrom`) wins on its days.
  An unchanged draft publishes nothing, whatever day is given.
- **A stored field list this version cannot read** (a newer field type from a newer program on
  another node) is refused with "programı güncelleyin", never a crash.

## Migrating from @handijit/domain-dynamic-form

1.0.0 is 0.1.1 under the `@handijitcom` scope with the changes made before the first
release. An archive build (with its archive peers) and this one were run side by side on 1,084,307
random calls of the pure functions and 1,100 random scenarios of 200 service calls on SQLite
(190,403 calls, ids and instants mapped); every difference is one of these:

| Before (0.1.1)                                                                                                                                                                                                | Now (1.0.0)                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `@handijit/data` ^0.9, `@handijit/decimal` ^0.1, `@handijit/tr` ^1.3                                                                                                                                          | `@handijitcom/data` ^2.0.0, `@handijitcom/date` ^1.0.0, `@handijitcom/decimal` ^1.0.0, `@handijitcom/tr` ^1.1.0 |
| Sensitive templates (`sensitive` on templates, revisions and the answered event), `dynamicform_sealed_answer` encrypted with the file's cipher                                                                | Removed (no sensitive data, no encryption, ORTAK §9): every answer is a `dynamicform_answer` row                |
| `responses.seal`, `verifySeal`, `revise`; `Seal`, `SealCheck`, `SealOptions`; the response's seal and correction fields and columns; `.sealed`, `.revised` events                                             | Removed (form sealing and correction revisions are not in the service engine's scope)                           |
| `responses.trail`, `answeredBy`; `ResponseTrail`, `TrailInput`, `TrailItem`, `TrailSection`, `TrailChange`; `answered_by`, `answered_at`                                                                      | Removed (the expertise "who, when" is not in the service engine's scope)                                        |
| Measurement maps (`measureMaps`, `dynamicform_measure_map`), `responses.importMeasurements`, `checkMeasureRows`, `readMeasurements`, `MEASURE_FORMATS`, `DECIMAL_MARKS` and their types, sentences and events | Removed (no measuring device in the service engine's scope); the measurement field stays                        |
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
| `build/index.mjs`   | 55.18 kB | 14.67 kB | 12.95 kB | 15.00 kB    |
| `build/sqlite.mjs`  | 72.31 kB | 16.61 kB | 14.32 kB | 19.00 kB    |
| `build/react.mjs`   | 39.41 kB | 10.87 kB | 9.63 kB  | 12.00 kB    |
| `build/testing.mjs` | 2.95 kB  | 1.12 kB  | 0.99 kB  | 1.40 kB     |
| `build/styles.css`  | 2.36 kB  | 0.73 kB  | 0.59 kB  | 0.90 kB     |

| Entry       | ESM                 | CommonJS            | Types                                       |
| ----------- | ------------------- | ------------------- | ------------------------------------------- |
| `.`         | `build/index.mjs`   | `build/index.cjs`   | `build/index.d.mts`, `build/index.d.ts`     |
| `./sqlite`  | `build/sqlite.mjs`  | `build/sqlite.cjs`  | `build/sqlite.d.mts`, `build/sqlite.d.ts`   |
| `./react`   | `build/react.mjs`   | `build/react.cjs`   | `build/react.d.mts`, `build/react.d.ts`     |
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

## Merged cards

When two cards become one, `moveSubject(type, fromId, toId, reason?)` moves the responses the card
owns or that observe it. Call it from domain-party's hooks, inside the merge's transaction; a merge
refused later takes everything back.

```ts
const party = createPartyStore(data, {
  onContactMerge: (from, to) => {
    forms.moveSubject("party.contact", from, to);
  },
  onAccountMerge: (from, to) => {
    forms.moveSubject("party.account", from, to);
  },
});
```

It answers `{ moved, merged }`; each moved row is journaled and keeps its version.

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
