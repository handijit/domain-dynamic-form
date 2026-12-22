import { TableCard, WriteButton } from "@handijitcom/app-kit/react";
import { fillText } from "@handijitcom/domain-dynamic-form";
import type {
  Field as FormField,
  FieldInput,
} from "@handijitcom/domain-dynamic-form";
import {
  ConfirmDialog,
  DataTable,
  toast,
  UISize,
  UIVariant,
} from "@handijitcom/ui";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { FormFieldDialog, kindLabels, refusalOf } from "./form-field-dialog";
import { useDynamicFormTexts } from "./texts-context";

/** Props of `FormFieldsEditor`. */
type FormFieldsEditorProps = {
  /** The template's draft fields (`forms.template.fields.get`). */
  fields: readonly FormField[];
  /** Saves the whole list (`forms.template.fields.save`) and reads it again. */
  onSave: (fields: readonly FieldInput[]) => Promise<void>;
  /** A line under the list: when a change comes into force. */
  footer?: ReactNode;
  /** The sentence of a failure; default a refusal's own, else "Form kaydedilemedi. …". */
  sayError?: (cause: unknown) => string;
  testId?: string;
};

type Open =
  | { readonly kind: "drop"; readonly field: FormField }
  | { readonly kind: "edit"; readonly field: FormField | null };

/**
 * A template's fields as a list: added, changed (`FormFieldDialog`), ordered and taken off, each
 * saved at once to the draft. While the program is read-only its buttons are greyed.
 */
const FormFieldsEditor = ({
  fields,
  onSave,
  footer,
  sayError,
  testId,
}: FormFieldsEditorProps): ReactElement => {
  const texts = useDynamicFormTexts();
  const t = texts.editor;
  const labels = kindLabels(t);
  const [open, setOpen] = useState<Open | null>(null);
  const [isSaving, setSaving] = useState(false);
  const close = (): void => setOpen(null);

  /** A change made without a form: its failure has no field to stand under. */
  const write = async (next: readonly FieldInput[]): Promise<void> => {
    setSaving(true);
    try {
      await onSave(next);
      close();
    } catch (cause) {
      toast.error(
        sayError?.(cause) ?? refusalOf(cause)?.message ?? texts.fill.saveFailed
      );
    }
    setSaving(false);
  };
  const move = (index: number, by: -1 | 1): void => {
    const next = [...fields];
    next.splice(index + by, 0, ...next.splice(index, 1));
    void write(next);
  };
  const button = (
    label: string,
    onClick: () => void,
    isDisabled = false
  ): ReactElement => (
    <WriteButton
      type="button"
      variant={UIVariant.SECONDARY}
      size={UISize.XSMALL}
      disabled={isDisabled || isSaving}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {label}
    </WriteButton>
  );

  return (
    <>
      <TableCard
        toolbar={
          <WriteButton
            type="button"
            variant={UIVariant.SECONDARY}
            onClick={() => setOpen({ kind: "edit", field: null })}
          >
            {t.add}
          </WriteButton>
        }
        {...(footer === undefined ? {} : { footer })}
      >
        <DataTable<FormField>
          label={t.title}
          rows={[...fields]}
          getRowKey={(field) => field.code}
          emptyMessage={t.empty}
          onRowActivate={(field) => setOpen({ kind: "edit", field })}
          columns={[
            {
              key: "label",
              label: t.label,
              isAlwaysVisible: true,
              render: ({ label, required }) =>
                required ? fillText(t.requiredMark, { label }) : label,
            },
            {
              key: "kind",
              label: t.kind,
              render: ({ kind }) => labels[kind],
            },
            {
              key: "section",
              label: t.section,
              render: ({ section }) => section || texts.display.empty,
            },
            {
              key: "actions",
              srLabel: t.actions,
              isPrintHidden: true,
              render: (field, index) => (
                <span className="hd-form-fields__actions">
                  {button(t.up, () => move(index, -1), index === 0)}
                  {button(
                    t.down,
                    () => move(index, 1),
                    index === fields.length - 1
                  )}
                  {button(t.drop, () => setOpen({ kind: "drop", field }))}
                </span>
              ),
            },
          ]}
          {...(testId === undefined ? {} : { testId })}
        />
      </TableCard>
      {open?.kind === "edit" && (
        <FormFieldDialog
          field={open.field}
          fields={fields}
          onSave={async (next) => {
            await onSave(next);
            close();
          }}
          onClose={close}
          {...(sayError === undefined ? {} : { sayError })}
          testId="form-field-dialog"
        />
      )}
      {open?.kind === "drop" && (
        <ConfirmDialog
          isOpen
          variant="destructive"
          title={fillText(t.dropTitle, { label: open.field.label })}
          description={t.dropBody}
          confirmLabel={t.drop}
          onClose={close}
          onConfirm={() =>
            write(fields.filter((field) => field !== open.field))
          }
        />
      )}
    </>
  );
};

export type { FormFieldsEditorProps };
export { FormFieldsEditor };
