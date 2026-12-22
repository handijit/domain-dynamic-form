import { ProgramRefusalError } from "@handijitcom/app-kit";
import { WriteFormDialog } from "@handijitcom/app-kit/react";
import { isServiceError } from "@handijitcom/data";
import type { FieldIssue } from "@handijitcom/data";
import { FIELD_KINDS, LIMITS } from "@handijitcom/domain-dynamic-form";
import type {
  DynamicFormTexts,
  Field as FormField,
  FieldInput,
  FieldKind,
} from "@handijitcom/domain-dynamic-form";
import {
  Checkbox,
  Field,
  FormGrid,
  FormGridItem,
  Input,
  QuantityInput,
  ReadOnlyValue,
  Select,
  Textarea,
} from "@handijitcom/ui";
import { useState } from "react";
import type { ReactElement } from "react";

import { draftIssues, draftOf, fieldOf, shownIssues } from "./field-draft";
import type { FieldDraft } from "./field-draft";
import { useDynamicFormTexts } from "./texts-context";

/** Props of `FormFieldDialog`. */
type FormFieldDialogProps = {
  /** The field to change; null adds one. */
  field: FormField | null;
  /** The template's fields, this one among them. */
  fields: readonly FormField[];
  /**
   * Saves the template's fields with this one in its place, and closes the dialog by unmounting
   * it. A refusal's issues (`fields.2.label`) go under the dialog's own fields.
   */
  onSave: (fields: readonly FieldInput[]) => void | Promise<void>;
  onClose: () => void;
  /** The sentence of a failure; default a refusal's own, else "Form kaydedilemedi. …". */
  sayError?: (cause: unknown) => string;
  testId?: string;
};

/** A field type in the user's words. */
const kindLabels = (
  t: DynamicFormTexts["editor"]
): Readonly<Record<FieldKind, string>> => ({
  text: t.kindText,
  yes_no: t.kindYesNo,
  choice: t.kindChoice,
  number: t.kindNumber,
  measurement: t.kindMeasurement,
  scale: t.kindScale,
  table: t.kindTable,
  photo: t.kindPhoto,
  signature: t.kindSignature,
});

const DECIMALS = Array.from({ length: LIMITS.decimals + 1 }, (_, count) => ({
  value: String(count),
  label: String(count),
}));

/** A refusal, whichever side of the bridge it is caught on; null for a fault. */
const refusalOf = (
  cause: unknown
): {
  readonly message: string;
  readonly fields: readonly FieldIssue[];
} | null =>
  isServiceError(cause) || cause instanceof ProgramRefusalError ? cause : null;

/**
 * One field of a template in a dialog: its words, its type and what that type needs, nothing else.
 * A saved field keeps its type and its code, by which the earlier answers are read. Render it to
 * open it; a program with another way to order the fields uses it without `FormFieldsEditor`.
 */
const FormFieldDialog = ({
  field,
  fields,
  onSave,
  onClose,
  sayError,
  testId,
}: FormFieldDialogProps): ReactElement => {
  const texts = useDynamicFormTexts();
  const t = texts.editor;
  const labels = kindLabels(t);
  const [start] = useState(() => draftOf(field));
  const [draft, setDraft] = useState(start);
  const [issues, setIssues] = useState<readonly FieldIssue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setSaving] = useState(false);
  const set = (patch: Partial<FieldDraft>): void =>
    setDraft((now) => ({ ...now, ...patch }));
  const errorOf = (name: string): string | undefined =>
    issues.find((issue) => issue.field === name)?.message;
  const { kind } = draft;

  const names: ReadonlySet<string> = new Set([
    "label",
    "section",
    ...(kind === "scale" ? ["from", "to", "fromLabel", "toLabel"] : ["help"]),
    ...(kind === "choice" || kind === "table" ? ["lines"] : []),
    ...(kind === "number" || kind === "measurement"
      ? ["unit", "decimals"]
      : []),
    ...(kind === "measurement" ? ["lower", "upper"] : []),
  ]);
  const save = async (): Promise<void> => {
    setError(null);
    const missing = draftIssues(draft, t);
    setIssues(missing);
    if (missing.length > 0) return;
    const at = field === null ? fields.length : fields.indexOf(field);
    const next = fieldOf(
      draft,
      field,
      fields.map(({ code }) => code)
    );
    setSaving(true);
    try {
      await onSave([...fields.slice(0, at), next, ...fields.slice(at + 1)]);
    } catch (cause) {
      const refused = shownIssues(refusalOf(cause)?.fields ?? [], at);
      setIssues(refused);
      // What no field of the dialog shows is said over the buttons.
      const rest = refused.find((issue) => !names.has(issue.field));
      if (refused.length === 0 || rest !== undefined)
        setError(
          rest?.message ??
            sayError?.(cause) ??
            refusalOf(cause)?.message ??
            texts.fill.saveFailed
        );
    }
    setSaving(false);
  };

  const quantity = (
    key: "from" | "lower" | "to" | "upper",
    label: string,
    unitDigits: number
  ): ReactElement => (
    <FormGridItem span={6}>
      <Field label={label} error={errorOf(key)}>
        {(props) => (
          <QuantityInput
            {...props}
            unitDigits={unitDigits}
            value={draft[key]}
            onChange={(value) => set({ [key]: value })}
          />
        )}
      </Field>
    </FormGridItem>
  );
  const text = (
    key: "fromLabel" | "help" | "section" | "toLabel" | "unit",
    label: string,
    maxLength: number,
    hint?: string
  ): ReactElement => (
    <FormGridItem span={6}>
      <Field
        label={label}
        error={errorOf(key)}
        {...(hint === undefined ? {} : { hint })}
      >
        {(props) => (
          <Input
            {...props}
            maxLength={maxLength}
            value={draft[key]}
            onChange={(event) => set({ [key]: event.target.value })}
          />
        )}
      </Field>
    </FormGridItem>
  );
  const pick = <Value extends string>(
    label: string,
    options: { value: Value; label: string }[],
    value: Value,
    onChange: (value: Value) => void,
    isRequired = false
  ): ReactElement => (
    <Field label={label} isRequired={isRequired}>
      {({ id, ...aria }) => (
        <Select<Value>
          {...aria}
          id={id}
          label={label}
          options={options}
          value={value}
          onChange={onChange}
        />
      )}
    </Field>
  );
  return (
    <WriteFormDialog
      isOpen
      onClose={onClose}
      title={field === null ? t.add : field.label}
      submitLabel={texts.fill.save}
      isSubmitting={isSaving}
      isDirty={draft !== start}
      error={error}
      onSubmit={save}
      // The types ask different fields; the dialog keeps its width while one is picked.
      size="standard"
      {...(testId === undefined ? {} : { testId })}
    >
      <FormGrid>
        <FormGridItem span={12}>
          <Field label={t.label} isRequired error={errorOf("label")}>
            {(props) => (
              <Input
                {...props}
                maxLength={LIMITS.label}
                value={draft.label}
                onChange={(event) => set({ label: event.target.value })}
              />
            )}
          </Field>
        </FormGridItem>
        <FormGridItem span={6}>
          {field === null ? (
            pick(
              t.kind,
              // The plain text first: what a new field starts as.
              [...FIELD_KINDS]
                .sort(
                  (one, other) =>
                    Number(other === "text") - Number(one === "text")
                )
                .map((value) => ({ value, label: labels[value] })),
              kind,
              (picked) => set({ kind: picked }),
              true
            )
          ) : (
            // The type stays: old answers are read by it. Another type is another field.
            <ReadOnlyValue label={t.kind} value={labels[kind]} />
          )}
        </FormGridItem>
        {text("section", t.section, LIMITS.section, t.sectionHint)}
        {(kind === "choice" || kind === "table") && (
          <FormGridItem span={12}>
            <Field
              label={kind === "choice" ? t.options : t.columns}
              isRequired
              hint={t.linesHint}
              error={errorOf("lines")}
            >
              {(props) => (
                <Textarea
                  {...props}
                  rows={5}
                  value={draft.lines}
                  onChange={(event) => set({ lines: event.target.value })}
                />
              )}
            </Field>
          </FormGridItem>
        )}
        {(kind === "number" || kind === "measurement") && (
          <>
            {text("unit", t.unit, LIMITS.unit, t.unitHint)}
            <FormGridItem span={6}>
              {pick(t.decimals, DECIMALS, String(draft.decimals), (picked) =>
                set({ decimals: Number(picked) })
              )}
            </FormGridItem>
          </>
        )}
        {kind === "measurement" && (
          <>
            {quantity("lower", t.lower, draft.decimals)}
            {quantity("upper", t.upper, draft.decimals)}
          </>
        )}
        {kind === "scale" && (
          <>
            {quantity("from", t.from, 0)}
            {quantity("to", t.to, 0)}
            {text("fromLabel", t.fromLabel, LIMITS.section, t.fromLabelHint)}
            {text("toLabel", t.toLabel, LIMITS.section, t.toLabelHint)}
          </>
        )}
        {kind === "yes_no" && (
          <FormGridItem span={6}>
            {pick(
              t.normal,
              [
                { value: "", label: t.noNormal },
                { value: "yes", label: texts.display.yes },
                { value: "no", label: texts.display.no },
              ],
              draft.normal === null ? "" : draft.normal ? "yes" : "no",
              (picked) =>
                set({ normal: picked === "" ? null : picked === "yes" })
            )}
          </FormGridItem>
        )}
        {kind !== "scale" && text("help", t.help, LIMITS.help)}
        <FormGridItem span={12}>
          <Checkbox
            label={t.required}
            checked={draft.required}
            onChange={(event) => set({ required: event.target.checked })}
          />
          {kind === "choice" && (
            <Checkbox
              label={t.multiple}
              checked={draft.multiple}
              onChange={(event) => set({ multiple: event.target.checked })}
            />
          )}
        </FormGridItem>
      </FormGrid>
    </WriteFormDialog>
  );
};

export type { FormFieldDialogProps };
export { FormFieldDialog, kindLabels, refusalOf };
