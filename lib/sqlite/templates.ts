import {
  canonicalJson,
  isCalendarDate,
  searchWords,
  uniqueKey,
} from "@handijitcom/data";
import type { FieldIssue, Row } from "@handijitcom/data";
import { sortKeyTr } from "@handijitcom/tr";

import {
  checkFields,
  CODE_PATTERN,
  fillText,
  LIMITS,
  REF_TYPE_PATTERN,
  TEMPLATE_STATUSES,
} from "@handijitcom/domain-dynamic-form";
import type {
  Field,
  PublishOptions,
  Revision,
  RevisionId,
  RevisionSummary,
  TemplateDetail,
  TemplateId,
  TemplateInput,
  TemplateListInput,
  TemplateMatchInput,
  TemplateRow,
  TemplateStatus,
} from "@handijitcom/domain-dynamic-form";

import { readFields, REVISION_COLUMNS } from "./context";
import type { Internals, RevisionRow } from "./context";

/** The templates part of the service. */
type TemplatesPart = {
  /** Saves a template and its draft fields, none of them needed yet; answers the template as it now is. */
  readonly save: (input: TemplateInput) => TemplateDetail;
  /**
   * Makes the draft, which has a field by now, a new revision (`revision_no` one past the latest) and answers it; when the
   * draft is the latest revision already, answers that one and writes nothing. `version` is the
   * template's, as the user saw it, and a publish moves it; `effectiveFrom` the day the revision
   * is in force from (default today).
   */
  readonly publish: (
    id: TemplateId,
    version: number,
    options?: PublishOptions
  ) => Revision;
  /** A live template with its draft and latest revision; null when it is gone. */
  readonly get: (id: TemplateId) => TemplateDetail | null;
  /** A live template by its code, in any case (`IŞIK` finds `ışık`); null when there is none. */
  readonly byCode: (code: string) => TemplateDetail | null;
  /** The live templates, by name in Turkish order. */
  readonly list: (filter?: TemplateListInput) => TemplateRow[];
  readonly setStatus: (
    id: TemplateId,
    version: number,
    status: TemplateStatus
  ) => TemplateDetail;
  /** Soft delete; its revisions and responses stay readable. */
  readonly remove: (id: TemplateId, version: number) => void;
  /** Brings a removed template back, when its code is still free. */
  readonly restore: (id: TemplateId, version: number) => TemplateDetail;
  /** The template's revisions, the latest first. */
  readonly revisions: (id: TemplateId) => RevisionSummary[];
  /** A revision with its fields; null when there is none. */
  readonly revision: (id: RevisionId) => Revision | null;
  /** The latest revision of a template; null before its first publish. */
  readonly latestRevision: (id: TemplateId) => Revision | null;
  /**
   * The revision in force on `day` (default today): of those in force from that day or before,
   * the one in force from the latest day (the highest number among equals); null for none.
   */
  readonly revisionInForce: (id: TemplateId, day?: string) => Revision | null;
  /**
   * The active, published templates a response can be started with for a record (engine servis
   * `forms.response.start`, `hook.formFor`: from the work order type or the object type): each
   * restriction a template has (`ownerKind`, `targetType`, `targetKind`) equals the one given;
   * the most restricted first, then by name.
   */
  readonly match: (input: TemplateMatchInput) => TemplateRow[];
};

/** The order of a template's revisions, the latest first (two nodes may share a number). */
const LATEST_FIRST = "revision_no DESC, created_at DESC, id DESC";

/** A template row with its latest revision's number, as the lists read it. */
const TEMPLATE_SELECT = `SELECT t.*, (SELECT MAX(v.revision_no) FROM dynamicform_revision v WHERE v.template_id = t.id) AS revision_no
  FROM dynamicform_template t`;

/** Binary order of two sort keys (`sortKeyTr`'s keys sort as `compareTr` does). */
const byKey = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const toSummary = (row: RevisionRow): RevisionSummary => ({
  id: row.id as RevisionId,
  templateId: row.template_id as TemplateId,
  revisionNo: row.revision_no,
  code: row.code,
  name: row.name,
  publishedAt: row.created_at,
  effectiveFrom: row.effective_from,
});

/** What a revision is made of, in one spelling, to tell whether the draft moved since. */
const contentOf = (code: string, name: string, fields: string): string =>
  canonicalJson({ code, name, fields: JSON.parse(fields) as unknown });

const toRow = (row: Row): TemplateRow => ({
  id: row.id as TemplateId,
  version: row.version as number,
  code: row.code as string,
  name: row.name as string,
  kind: row.kind as string,
  targetType: row.target_type as string | null,
  ownerKind: row.owner_kind as string,
  targetKind: row.target_kind as string,
  description: row.description as string,
  status: row.status as TemplateStatus,
  createdAt: row.created_at as string,
  updatedAt: row.updated_at as string,
  revisionNo: (row.revision_no as number | null) ?? null,
});

const createTemplates = (x: Internals): TemplatesPart => {
  const t = x.texts.templates;

  const latestRow = (id: string): RevisionRow | undefined =>
    x.get<RevisionRow>(
      `SELECT ${REVISION_COLUMNS} FROM dynamicform_revision WHERE template_id = ? ORDER BY ${LATEST_FIRST} LIMIT 1`,
      id
    );

  const detail = (row: Row): TemplateDetail => {
    const latest = latestRow(row.id as string);
    const fields = readFields(row.fields as string, x.texts);
    if (fields === null) x.fail("CONFLICT", t.unreadable);
    return {
      ...toRow({ ...row, revision_no: latest?.revision_no ?? null }),
      fields: fields as Field[],
      latestRevision: latest === undefined ? null : toSummary(latest),
      unpublished:
        latest === undefined ||
        contentOf(latest.code, latest.name, latest.fields) !==
          contentOf(
            row.code as string,
            row.name as string,
            row.fields as string
          ),
    };
  };

  /** The live template, or the refusal. */
  const live = (id: unknown): Row => {
    const row = typeof id === "string" ? x.stores.template.get(id) : undefined;
    if (row === undefined) return x.fail("NOT_FOUND", t.notFound);
    return row;
  };

  const codeTaken = (codeKey: string, except: string | null): boolean =>
    x.get(
      "SELECT 1 FROM dynamicform_template WHERE code_key = ? AND deleted_at IS NULL AND id IS NOT ?",
      codeKey,
      except
    ) !== undefined;

  /** The template's own parts read and checked, with every issue. */
  const readInput = (input: TemplateInput) => {
    const issues: FieldIssue[] = [];
    const issue = (field: string, message: string): void => {
      issues.push({ field, message });
    };
    const text = (
      value: unknown,
      field: string,
      max: number,
      tooLong: string,
      required: string | null
    ): string => {
      if (value === undefined || value === null) {
        if (required !== null) issue(field, required);
        return "";
      }
      if (typeof value !== "string") {
        issue(field, x.texts.common.invalid);
        return "";
      }
      const trimmed = value.trim();
      if (trimmed === "" && required !== null) issue(field, required);
      else if (trimmed.length > max) issue(field, fillText(tooLong, { max }));
      return trimmed;
    };
    const kindCode = (value: unknown, field: string, message: string) => {
      const code = value ?? "";
      if (
        typeof code !== "string" ||
        (code !== "" && !CODE_PATTERN.test(code))
      ) {
        issue(field, fillText(message, { max: LIMITS.code }));
        return "";
      }
      return code;
    };
    const code = text(
      input.code,
      "code",
      LIMITS.templateCode,
      t.codeTooLong,
      t.codeRequired
    );
    const name = text(
      input.name,
      "name",
      LIMITS.name,
      t.nameTooLong,
      t.nameRequired
    );
    const description = text(
      input.description,
      "description",
      LIMITS.description,
      t.descriptionTooLong,
      null
    );
    const kind = kindCode(input.kind, "kind", t.kindInvalid);
    const targetType = input.targetType ?? null;
    if (
      targetType !== null &&
      (typeof targetType !== "string" ||
        targetType.length > LIMITS.refType ||
        !REF_TYPE_PATTERN.test(targetType))
    )
      issue("targetType", t.targetTypeInvalid);
    const ownerKind = kindCode(
      input.ownerKind,
      "ownerKind",
      t.ownerKindInvalid
    );
    const targetKind = kindCode(
      input.targetKind,
      "targetKind",
      t.targetKindInvalid
    );
    const status = input.status ?? "active";
    if (!TEMPLATE_STATUSES.includes(status)) issue("status", t.statusInvalid);
    const checked = checkFields(input.fields, x.texts, { isDraft: true });
    issues.push(...checked.issues);
    return {
      issues,
      values: {
        code,
        code_key: uniqueKey(code),
        name,
        name_sort: sortKeyTr(name),
        kind,
        target_type: typeof targetType === "string" ? targetType : null,
        owner_kind: ownerKind,
        target_kind: targetKind,
        description,
        status,
        fields: canonicalJson(checked.fields),
      },
    };
  };

  const save = (input: TemplateInput): TemplateDetail => {
    if (typeof input !== "object" || input === null)
      throw new TypeError("templates.save: the input must be an object");
    return x.data.transaction(() => {
      const isNew = input.id === null || input.id === undefined;
      const before = isNew ? null : live(input.id);
      const version = before === null ? 0 : x.versionOf(input.version);
      const { issues, values } = readInput(input);
      if (
        issues.every((entry) => entry.field !== "code") &&
        codeTaken(
          values.code_key,
          before === null ? null : (before.id as string)
        )
      )
        issues.push({ field: "code", message: t.codeTaken });
      x.refuseAll(issues, t.saveFailed);
      const row =
        before === null
          ? x.stores.template.insert(values)
          : x.stores.template.update(before.id as string, version, values);
      x.emit({
        type: "dynamicform.template.saved",
        templateId: row.id as TemplateId,
        isNew,
      });
      return detail(row);
    });
  };

  const publish = (
    id: TemplateId,
    version: number,
    options: PublishOptions = {}
  ): Revision =>
    x.data.transaction(() => {
      const row = live(id);
      x.assertVersion(row, x.versionOf(version));
      const effectiveFrom = options.effectiveFrom ?? x.today();
      if (!isCalendarDate(effectiveFrom))
        x.fail("INVALID", t.effectiveFromInvalid, "effectiveFrom");
      if (readFields(row.fields as string, x.texts)?.length === 0)
        x.fail("INVALID", t.fieldsRequired, "fields");
      const latest = latestRow(id);
      if (
        latest !== undefined &&
        contentOf(latest.code, latest.name, latest.fields) ===
          contentOf(
            row.code as string,
            row.name as string,
            row.fields as string
          )
      )
        return x.readRevision(latest);
      const inserted = x.stores.revision.insert({
        template_id: id,
        revision_no: (latest?.revision_no ?? 0) + 1,
        code: row.code,
        name: row.name,
        fields: row.fields,
        effective_from: effectiveFrom,
      });
      x.touch(x.stores.template, row);
      const revision = x.readRevision(
        x.revisionRow(inserted.id as string) as RevisionRow
      );
      x.emit({
        type: "dynamicform.template.published",
        templateId: id,
        revisionId: revision.id,
        revisionNo: revision.revisionNo,
      });
      return revision;
    });

  const get = (id: TemplateId): TemplateDetail | null => {
    const row = typeof id === "string" ? x.stores.template.get(id) : undefined;
    return row === undefined ? null : detail(row);
  };

  const byCode = (code: string): TemplateDetail | null => {
    if (typeof code !== "string") return null;
    const row = x.get<{ id: string }>(
      "SELECT id FROM dynamicform_template WHERE code_key = ? AND deleted_at IS NULL",
      uniqueKey(code)
    );
    return row === undefined ? null : get(row.id as TemplateId);
  };

  /**
   * The live templates a condition keeps: by name in Turkish order (`name_sort`), then by code
   * in Turkish order, then in the order they were made; `restrictions` first when given.
   */
  const rows = (
    where: readonly string[],
    params: readonly string[],
    restrictions = false
  ): TemplateRow[] => {
    const found = x.all<Row>(
      `${TEMPLATE_SELECT} WHERE ${["t.deleted_at IS NULL", ...where].join(" AND ")} ORDER BY t.created_at, t.id`,
      ...params
    );
    const restricted = (row: Row): number =>
      (row.owner_kind === "" ? 0 : 1) +
      (row.target_kind === "" ? 0 : 1) +
      (row.target_type === null ? 0 : 1);
    return found
      .map((row) => ({ row, codeSort: sortKeyTr(row.code as string) }))
      .sort(
        (a, b) =>
          (restrictions ? restricted(b.row) - restricted(a.row) : 0) ||
          byKey(a.row.name_sort as string, b.row.name_sort as string) ||
          byKey(a.codeSort, b.codeSort)
      )
      .map(({ row }) => toRow(row));
  };

  const list = (filter: TemplateListInput = {}): TemplateRow[] => {
    const where: string[] = [];
    const params: string[] = [];
    if (filter.kind !== undefined) {
      where.push("t.kind = ?");
      params.push(filter.kind);
    }
    if (filter.status !== undefined) {
      where.push("t.status = ?");
      params.push(filter.status);
    }
    const words = filter.query === undefined ? [] : searchWords(filter.query);
    for (const word of words) {
      // Each word starts a word of the folded code or name (data contract §6), on the `search`
      // column data's store keeps. A folded word holds only letters and digits: nothing in it
      // reads as a LIKE pattern.
      where.push("(' ' || t.search) LIKE ?");
      params.push(`% ${word}%`);
    }
    return rows(where, params);
  };

  const setStatus = (
    id: TemplateId,
    version: number,
    status: TemplateStatus
  ): TemplateDetail =>
    x.data.transaction(() => {
      const row = live(id);
      const checked = x.versionOf(version);
      if (!TEMPLATE_STATUSES.includes(status))
        x.fail("INVALID", t.statusInvalid, "status");
      const updated = x.stores.template.update(row.id as string, checked, {
        status,
      });
      x.emit({
        type: "dynamicform.template.saved",
        templateId: id,
        isNew: false,
      });
      return detail(updated);
    });

  const remove = (id: TemplateId, version: number): void => {
    x.data.transaction(() => {
      const row = live(id);
      x.stores.template.remove(row.id as string, x.versionOf(version));
      x.emit({ type: "dynamicform.template.removed", templateId: id });
    });
  };

  const restore = (id: TemplateId, version: number): TemplateDetail =>
    x.data.transaction(() => {
      const row =
        typeof id === "string"
          ? x.stores.template.get(id, { deleted: true })
          : undefined;
      if (row === undefined) return x.fail("NOT_FOUND", t.notFound);
      const checked = x.versionOf(version);
      if (
        row.deleted_at !== null &&
        codeTaken(row.code_key as string, row.id as string)
      )
        x.fail("CONFLICT", t.codeTaken, "code");
      const restored = x.stores.template.restore(row.id as string, checked);
      x.emit({
        type: "dynamicform.template.saved",
        templateId: id,
        isNew: false,
      });
      return detail(restored);
    });

  const revisions = (id: TemplateId): RevisionSummary[] =>
    x
      .all<RevisionRow>(
        `SELECT ${REVISION_COLUMNS} FROM dynamicform_revision WHERE template_id = ? ORDER BY ${LATEST_FIRST}`,
        id
      )
      .map(toSummary);

  const revision = (id: RevisionId): Revision | null => {
    const row = typeof id === "string" ? x.revisionRow(id) : undefined;
    return row === undefined ? null : x.readRevision(row);
  };

  const latestRevision = (id: TemplateId): Revision | null => {
    const row = typeof id === "string" ? latestRow(id) : undefined;
    return row === undefined ? null : x.readRevision(row);
  };

  const revisionInForce = (id: TemplateId, day?: string): Revision | null => {
    const on = day ?? x.today();
    if (!isCalendarDate(on))
      x.fail("INVALID", x.texts.responses.dayInvalid, "day");
    const row = typeof id === "string" ? x.inForceRow(id, on) : undefined;
    return row === undefined ? null : x.readRevision(row);
  };

  const match = (input: TemplateMatchInput): TemplateRow[] => {
    const where = [
      "t.status = 'active'",
      "EXISTS (SELECT 1 FROM dynamicform_revision v WHERE v.template_id = t.id)",
      "(t.owner_kind = '' OR t.owner_kind = ?)",
      "(t.target_kind = '' OR t.target_kind = ?)",
      "(t.target_type IS NULL OR t.target_type = ?)",
    ];
    const params: string[] = [
      input.ownerKind ?? "",
      input.targetKind ?? "",
      input.targetType ?? "",
    ];
    if (input.kind !== undefined) {
      where.push("t.kind = ?");
      params.push(input.kind);
    }
    // The most restricted first: each restriction a template has narrows whom it is for.
    return rows(where, params, true);
  };

  return {
    save,
    publish,
    get,
    byCode,
    list,
    setStatus,
    remove,
    restore,
    revisions,
    revision,
    latestRevision,
    revisionInForce,
    match,
  };
};

export { createTemplates };
export type { TemplatesPart };
