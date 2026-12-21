import { isServiceError } from "@handijitcom/data";
import { FormDialog } from "@handijitcom/ui";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { FormFill } from "./form-fill";
import type { FillPorts } from "./form-fill";
import { useDynamicFormTexts } from "./texts-context";
import { useFormFill } from "./use-form-fill";
import type {
  FilledValues,
  FormFillOptions,
  FormFillState,
} from "./use-form-fill";

/** Props of `FormFillDialog`. */
type FormFillDialogProps = FormFillOptions & {
  /** The form's name ("Renk kartı"). */
  title: string;
  description?: ReactNode;
  /**
   * Saves the values (`forms.response.answer`'s `values`) and closes the dialog by unmounting it.
   * A refusal's issues (`ServiceError.fields`) go under their fields.
   */
  onSave: (values: FilledValues, form: FormFillState) => void | Promise<void>;
  onClose: () => void;
  /** The primary button; default "Kaydet". */
  submitLabel?: string;
  /** Whether required fields must be filled to save. Default true; false saves a draft. */
  isComplete?: boolean;
  ports?: FillPorts;
  /** The sentence of a failure; default a `ServiceError`'s own, else "Form kaydedilemedi. …". */
  sayError?: (cause: unknown) => string;
  /** What stands above the footer beside the fields: a reason for the changes, a consent's text. */
  children?: (form: FormFillState) => ReactNode;
  testId?: string;
};

/**
 * A form filled in a dialog, up to seven fields (TASARIM section 4; a longer one sits on a page
 * with `FormFill`). Render it to open it.
 */
const FormFillDialog = ({
  title,
  description,
  onSave,
  onClose,
  submitLabel,
  isComplete = true,
  ports,
  sayError,
  children,
  testId,
  ...options
}: FormFillDialogProps): ReactElement => {
  const texts = useDynamicFormTexts();
  const form = useFormFill(options);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (): Promise<void> => {
    setError(null);
    const values = form.check({ isComplete });
    if (values === null) return;
    setSaving(true);
    try {
      await onSave(values, form);
    } catch (cause) {
      const refusal = isServiceError(cause) ? cause : null;
      const issues = refusal?.fields ?? [];
      const rest = form.applyIssues(issues);
      if (issues.length === 0 || rest.length > 0)
        setError(
          sayError?.(cause) ??
            rest[0]?.message ??
            refusal?.message ??
            texts.fill.saveFailed
        );
    }
    setSaving(false);
  };

  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={title}
      {...(description === undefined ? {} : { description })}
      submitLabel={submitLabel ?? texts.fill.save}
      onSubmit={save}
      isSubmitting={isSaving}
      isDirty={form.isDirty}
      error={error}
      // A table's columns need the wide dialog however few the fields are.
      {...(options.fields.some(({ kind }) => kind === "table")
        ? { size: "standard" as const }
        : {})}
      {...(testId === undefined ? {} : { testId })}
    >
      <FormFill
        form={form}
        isDisabled={isSaving}
        {...(ports === undefined ? {} : { ports })}
      />
      {children?.(form)}
    </FormDialog>
  );
};

export type { FormFillDialogProps };
export { FormFillDialog };
