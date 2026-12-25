# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.9.0] - 2026-12-26

### Added

- `withUnit(number, unit)`: a number in words with its unit, for a screen or a printout that writes one itself.

### Fixed

- A per cent is written as Turkish writes it, "%9,4", a band "%8,5 – %10,5" and a change "+%1,2", by `answerText`,
  `normalText`, the answers' printout and the comparison. They wrote "9,4 %".

## [1.8.0] - 2026-12-23

### Added

- `responses.list({ offset })`: a file with more responses than one read gives is read a page at a time.

## [1.7.0] - 2026-12-23

### Added

- `formOps({ now })`: the moment a response is started at, an engine's company clock. A sample load that
  writes last month's forms gives them last month's days. Without it the file's clock, as before.

## [1.6.0] - 2026-12-22

### Added

- `createDynamicFormService({ answersTogether: true })`: a response's answers in one column of its own row,
  not a row and two index entries each, for a program whose file holds long forms by the thousand. Off by
  default; answers already written stay in their rows and are read as before.
- Schema version 3: `dynamicform_response.answers` (empty unless the option is on).

## [1.5.2] - 2026-12-22

### Changed

- `@handijitcom/app-kit` 8 is accepted beside 7: nothing this package uses changed in it.

## [1.5.1] - 2026-12-22

### Fixed

- No button of the package sends the form it stands in by itself: each says its type, and lint
  (`handijit/button-has-type`, `@handijitcom/config` 1.6) refuses one that does not.

## [1.5.0] - 2026-12-22

### Added

- `/react`: `FormFieldsEditor` (a template's fields added, changed, ordered and taken off) and its
  `FormFieldDialog`; `fieldCode` makes a field's code of its label. The words are `DYNAMIC_FORM_TEXTS.editor`.

### Changed

- A template may be saved without a field yet, by `templates.save`, the template record and
  `forms.template.fields.save`; its publish asks for one (`INVALID` on `fields`).
- The react entry needs `@handijitcom/app-kit` 7.3.

## [1.4.0] - 2026-12-22

### Added

- `moveSubject(type, fromId, toId, reason?)`: when two cards become one, moves the responses the
  card owns or that observe it inside the merge's transaction (`SubjectMover`, `SubjectMove`).

## [1.3.0] - 2026-12-22

### Added

- The `/react` entry and `styles.css`: `useFormFill`, `FormFill` and `FormFillDialog` (every field
  type; a table's rows added, removed and walked with the keyboard; the previous response carried
  over with "Aynısını kullan", taken back, and each change shown; every refusal at its field or
  cell), `FormAnswers` (a response read only), `AnswerComparison` (responses side by side),
  `DynamicFormTextsProvider`. A photo and a signature are the program's own controls (`ports`).
- `normalText`: a field's normal in words.
- `forms.response.previous` answers each response's own `fields`, so one filled on another revision
  can be read and compared.
- The `fill` and `view` sentences of `DYNAMIC_FORM_TEXTS`.
- Optional peers for the screens: `@handijitcom/ui` ^4.14.0, `@handijitcom/app-kit` ^7.1.0, `react`
  ^19.0.0, `react-bootstrap-icons` >=1.11.0. The other entries do not load them.

### Fixed

Behaviour of the service engine's measurement dialog that the screens do not carry over:

- A yes/no nobody touched was recorded as "Hayır"; it stays unanswered.

## [1.2.0] - 2026-12-22

### Added

- The `table` field type: rows under fixed columns, each column a yes/no, choice, number,
  measurement, scale or text field (`TableField`, `TableColumn`, `TableRow`, `COLUMN_KINDS`,
  `LIMITS.columns`, `LIMITS.rows`). A refused cell is named `answers.<code>.<row>.<column>`; an empty
  required cell stops completion. `sampleTable` from `/testing`.
- `FieldComparison.rows`: a table's rows beside the previous answer's, paired by the first column.
  `compareAnswers` takes the earlier revision's fields too.
- `responses.prefill` and `prefillFrom` of `responses.start`: a new response with the answers of the
  target's latest response or a named one that still fit; the pure `prefillAnswers`.
- `printAnswers`, `answerText`: a form's answers in words for a printout, a table with its columns
  and rows.
- The engine bridge: `formTemplateRecord`, `formChannels`, `formOperations`, and from `/sqlite`
  `formTemplateService`, `formOps`. The engine gives the target type, its kinds, words and channels.

### Changed

- The module's schema is version 2: `dynamicform_answer` is made anew with a CHECK that takes
  `table`, and every row of an earlier file is carried over as it is. The first step is unchanged;
  published revisions and saved responses are not touched.
- Requires `@handijitcom/engine-kit` ^2.1.0 and `@handijitcom/data` ^2.6.0.

### Fixed

Behaviour of the service engine's forms module that the bridge does not carry over:

- Saving a template's card made a passive template active, emptied its description and narrowed a
  template for any record to the engine's target type.
- Starting a response by its kinds without a target kind missed the template that
  `forms.template.match` had answered.
- The template list ignored the order asked for.

## [1.1.0] - 2026-12-13

### Added

- `DYNAMIC_FORM_MODULE` from `/sqlite`: the module (`dynamicform`) for `@handijitcom/engine-kit`'s migration
  chain, so an engine declares it without an adapter.

## [1.0.0] - 2026-12-12

First release under the `@handijitcom` scope: previously `@handijit/domain-dynamic-form` 0.1.1,
unpublished and used by no program, so the owner's decisions of 12 December 2026 are taken here
instead of in a later major: no sensitive data and no encryption (D32), the service engine's
revised `forms` module (its Ek A leaves form sealing, correction responses, the expertise
"who, when" and measuring devices for a later version), English names and the data contract's polymorphic types, the
contract's sort column and one schema step. The three entries are the same
(`@handijitcom/domain-dynamic-form`, `/sqlite`, `/testing`). An archive build (with its archive
peers) and this one were run side by side on 1,084,307 random calls of the pure functions and
1,100 random scenarios of 200 service calls on SQLite (190,403 calls, ids and instants mapped);
they differ only where listed below.
[The README's migration table](./README.md#migrating-from-handijitdomain-dynamic-form) lists each
change.

### Changed

- **Renamed** to `@handijitcom/domain-dynamic-form`; the entries import each other by the new name.
- **One schema step** (`DYNAMIC_FORM_SCHEMA_VERSION` 1, was 2): `DYNAMIC_FORM_SCHEMA_SQL` replaces
  `DYNAMIC_FORM_SCHEMA_V1_SQL` and `DYNAMIC_FORM_SCHEMA_V2_SQL`; no file was made before.
- **A revision's `effectiveFrom` is always a day** (`string`, column `NOT NULL`): the NULL of a
  0.1.0 revision is gone with the migration.
- **The sort column is `name_sort`** (data contract §6) on templates, filled
  with `@handijitcom/tr`'s `sortKeyTr`; ties on the name sort by the code's `sortKeyTr`. The order
  is the archive's `compareTurkish` order on every list compared.
- **English names and the data contract's types** (data contract §2): the examples and sentences
  name `asset.object` and `workorder.work_order` (were `nesne.object`, `isemri.work_order`); the
  table declarations carry no Turkish `specName`.
- **"Today"** comes from `@handijitcom/date`'s `instantToZonedTime` (was `@handijit/tr`'s).
- **`answerId(responseId, code)`** takes no `sealed` flag; a plain answer's id is the one 0.1.1
  gave.
- **Peers**: `@handijitcom/data` ^2.0.0 (was `@handijit/data` ^0.9.0), `@handijitcom/date` ^1.0.0
  (new), `@handijitcom/decimal` ^1.0.0 (was ^0.1.1) and `@handijitcom/tr` ^1.1.0 (was ^1.3.0).
- The tooling comes from `@handijitcom/config`; `verify` adds a build check and the tarball smoke
  test installs the peers from npm.

### Fixed

- A publish kept the template's `version`, and a save that changed only a response's answers or
  notes kept the response's: a copy read before went through and wrote over the other user's
  draft or answers. Revisions and answers are now the record's parts: such a write moves its
  `version` (a new `parts_changes` column counts them) and the stale write is refused with
  `VERSION_CONFLICT`. A save that changes nothing keeps the version.
- A field coded `constructor` (a valid code) read `Object` when unanswered: a response completed
  with that required field empty, `validateAnswers` took it as answered, quick entry skipped it and
  `compareAnswers` marked it not comparable. Answers are looked up by their own fields now.
- `fillText` filled a mark named after an `Object` member (`{constructor}`) with that member's
  source; only the values' own fields fill a mark now.

### Removed

- **Sensitive templates and sealed answers** (no sensitive data, no encryption: D32): the
  template's and the revision's `sensitive` flag (input, row, summary, column, publish content),
  `dynamicform_sealed_answer` and its store, the cipher check and its sentence (`noCipher`), and
  the answered event's `sensitive` field; the event names every value. Such answers are stored
  like any other, in `dynamicform_answer`.
- **Form sealing and correction responses** (engine servis Ek A): `responses.seal`,
  `responses.verifySeal`, `responses.revise`, the types `Seal`, `SealCheck`, `SealOptions`, the
  response's `sealedAt`, `sealedBy`, `sealDigest`, `revisesId`, `reviseReason`, `correctionNo`,
  `supersededBy` and their columns, the `dynamicform.response.sealed` and `.revised` events,
  `LIMITS.reason` and their sentences.
- **The answer trail** (engine servis Ek A, E16): `responses.trail`, the `answeredBy` option of
  `responses.save` and `responses.importMeasurements`, the types `ResponseTrail`, `TrailInput`,
  `TrailItem`, `TrailSection`, `TrailChange`, the `answered_by` and `answered_at` columns and their
  sentences. The data journal still names who wrote each answer.
- **Measurement maps and device files** (engine servis Ek A: no measuring device is connected
  in this version): `measureMaps` (`save`, `get`, `list`, `remove`, `restore`) and the
  `dynamicform_measure_map` table, `responses.importMeasurements`, the CSV and PDF readers
  `checkMeasureRows` and `readMeasurements`, `MEASURE_FORMATS`, `DECIMAL_MARKS`, the `LIMITS`
  `mapRows`, `source`, `deviceNote` and `headerScan`, the types `MeasureMapId`, `MeasureMap`,
  `MeasureMapRow`, `MeasureMapInput`, `MeasureMapListInput`, `MeasureFormat`, `DecimalMark`,
  `MeasureCell`, `MeasureInput`, `MeasureValue`, `MeasurePreview`, `MeasureRowsCheck`,
  `ImportMeasurementsOptions`, `MeasureMapsPart`, the `measure` sentences and the
  `dynamicform.measure_map.saved` and `.removed` events. The measurement field (a bounded `Qty4`
  the user types) stays.
- The `contract` step (`@handijit/program-tools`); the data contract's checks are the package's
  own unit tests.
- Code no input could reach: a JSON parse fallback for columns whose CHECK holds valid JSON.

[Unreleased]: https://github.com/handijit/domain-dynamic-form/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/handijit/domain-dynamic-form/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/handijit/domain-dynamic-form/releases/tag/v1.0.0
