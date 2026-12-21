import {
  answerText,
  fillText,
  normalText,
} from "@handijitcom/domain-dynamic-form";
import type {
  AnswerValue,
  DynamicFormTexts,
  Field as FormField,
  PhotoField,
  RowComparison,
  Signature,
  SignatureField,
} from "@handijitcom/domain-dynamic-form";
import {
  Button,
  Field,
  formatDate,
  FormGrid,
  FormGridItem,
  Heading,
  UISize,
  UIVariant,
} from "@handijitcom/ui";
import type { FormGridSpan } from "@handijitcom/ui";
import { Fragment, useEffect, useId } from "react";
import type { ReactElement, ReactNode } from "react";

import { rowChanges } from "./change-words";
import { own } from "./own";
import { sectionsOf } from "./sections";
import { TableInput } from "./table-input";
import { useDynamicFormTexts } from "./texts-context";
import type { FormFillState, PastResponse } from "./use-form-fill";
import { MAX_CHIPS, ValueControl } from "./value-control";

/** What a photo or signature control of the program gets; it draws its own label and error. */
type FillSlot<F, V> = {
  readonly field: F;
  /** The id for the control. */
  readonly id: string;
  readonly value: V | null;
  /** The new value (references the program already keeps); null clears it. */
  readonly onChange: (value: V | null) => void;
  readonly error: string | undefined;
  readonly hint: string | undefined;
  readonly isDisabled: boolean;
};

/**
 * The program's controls for what this package does not keep: photos and a signature. A form with
 * such a field and no control for it says that it cannot be given on this screen.
 */
type FillPorts = {
  readonly photo?: (slot: FillSlot<PhotoField, readonly string[]>) => ReactNode;
  readonly signature?: (slot: FillSlot<SignatureField, Signature>) => ReactNode;
};

/** Props of `FormFill`. */
type FormFillProps = {
  /** The state of `useFormFill`. */
  form: FormFillState;
  ports?: FillPorts;
  /** The form is being saved. */
  isDisabled?: boolean;
  testId?: string;
};

const WIDE_KINDS: readonly FormField["kind"][] = [
  "table",
  "photo",
  "signature",
];

/** The columns a field takes (TASARIM section 5). */
const spanOf = (field: FormField): FormGridSpan => {
  if (WIDE_KINDS.includes(field.kind)) return 12;
  if (field.kind === "text") return field.multiline ? 12 : 6;
  if (field.kind === "choice")
    return field.multiple ||
      (field.options.length > 3 && field.options.length <= MAX_CHIPS)
      ? 12
      : 6;
  return field.kind === "number" || field.kind === "measurement" ? 4 : 6;
};

/** What stands under a field: its help, a scale's ends, its normal and the previous answer. */
const hintOf = (
  field: FormField,
  form: FormFillState,
  isChanged: boolean,
  texts: DynamicFormTexts
): string => {
  const parts = [field.help];
  if (field.kind === "scale")
    parts.push(
      ...(
        [
          [field.min, field.minLabel],
          [field.max, field.maxLabel],
        ] as const
      )
        .filter(([, label]) => label !== "")
        .map(([end, label]) => `${String(end)}: ${label}`)
    );
  // A yes/no or a choice opens on its normal answer; only a number's band has to be known.
  const normal =
    field.kind === "measurement" || field.kind === "scale"
      ? normalText(field, texts)
      : "";
  if (normal !== "") parts.push(fillText(texts.fill.normal, { value: normal }));
  const { previous } = form;
  const before = previous?.fields.find(({ code }) => code === field.code);
  const answer = previous === null ? null : own(previous.answers, field.code);
  // A long text is not repeated under its box unless it was changed; a table tells its rows.
  const isTold =
    before !== undefined &&
    answer !== null &&
    !WIDE_KINDS.includes(before.kind) &&
    (isChanged || before.kind !== "text");
  if (isTold)
    parts.push(
      fillText(texts.fill.previous, {
        value: answerText(before, answer.value, texts),
      })
    );
  if (isChanged && field.kind !== "table") parts.push(texts.fill.changed);
  return parts.filter((part) => part !== "").join(" · ");
};

/** The line above the fields that carries the previous answers over, and takes them back. */
const PreviousBar = ({
  form,
  texts,
  isDisabled,
}: {
  form: FormFillState;
  texts: DynamicFormTexts;
  isDisabled: boolean;
}): ReactElement | null => {
  const { previous, isCarried, skipped, canUndo } = form;
  if (previous === null) return null;
  const date = formatDate(previous.filledAt);
  return (
    <div className="hd-form-fill__previous">
      <p role="status">
        {fillText(isCarried ? texts.fill.carried : texts.fill.lastResponse, {
          date,
        })}
        {skipped.length > 0 &&
          ` ${fillText(texts.fill.skipped, { fields: skipped.join(texts.common.listSeparator) })}`}
      </p>
      {(!isCarried || canUndo) && (
        <Button
          type="button"
          variant={UIVariant.SECONDARY}
          size={UISize.SMALL}
          disabled={isDisabled}
          onClick={isCarried ? form.undoPrevious : form.takePrevious}
        >
          {isCarried ? texts.fill.undoPrevious : texts.fill.usePrevious}
        </Button>
      )}
    </div>
  );
};

/** Moves the focus to the first refused control; a group's first part when the group is marked. */
const focusFirstRefused = (root: HTMLElement): void => {
  const marked = root.querySelector<HTMLElement>(
    '[aria-invalid="true"], [data-invalid]'
  );
  if (marked === null) return;
  marked.focus();
  if (document.activeElement !== marked)
    marked
      .querySelector<HTMLElement>("input, button:not([tabindex='-1'])")
      ?.focus();
};

/**
 * A form's fields to fill, on ui's form grid: every field type by its control, the sections with
 * their names, the previous response carried over with "Aynısını kullan" and what differs from it
 * marked, each refusal at its own field or cell. It sits in the host's card or dialog; the state
 * is `useFormFill`'s, whose `check` gives the values to save.
 */
const FormFill = ({
  form,
  ports = {},
  isDisabled = false,
  testId,
}: FormFillProps): ReactElement => {
  const texts = useDynamicFormTexts();
  const prefix = useId();
  const { fields, refusals, rootRef } = form;

  useEffect(() => {
    if (refusals > 0) focusFirstRefused(rootRef.current as HTMLDivElement);
  }, [refusals, rootRef]);

  const controlOf = (field: FormField): ReactNode => {
    const { code } = field;
    const id = `${prefix}-${code}`;
    const change = form.changes.find((each) => each.code === code);
    const hint = hintOf(field, form, change !== undefined, texts);
    const error = own(form.errors, code) ?? undefined;
    const value = own(form.values, code);
    const onChange = (next: AnswerValue | null): void =>
      form.setValue(code, next);

    if (field.kind === "photo" || field.kind === "signature") {
      const slot = {
        id,
        error,
        hint: hint === "" ? undefined : hint,
        isDisabled,
        onChange,
      };
      const drawn =
        field.kind === "photo"
          ? ports.photo?.({
              ...slot,
              field,
              value: value as readonly string[] | null,
            })
          : ports.signature?.({
              ...slot,
              field,
              value: value as Signature | null,
            });
      return (
        drawn ?? (
          <Field
            id={id}
            label={field.label}
            isRequired={field.required}
            {...(error === undefined ? {} : { error })}
          >
            {() => (
              <p id={id} className="hd-form-fill__unavailable">
                {field.kind === "photo"
                  ? texts.fill.photoUnavailable
                  : texts.fill.signatureUnavailable}
              </p>
            )}
          </Field>
        )
      );
    }

    const rows =
      field.kind === "table" && change !== undefined
        ? rowChanges(
            field,
            (form.previous as PastResponse).fields,
            change.rows as readonly RowComparison[],
            texts
          )
        : [];
    return (
      <>
        <Field
          id={id}
          label={field.label}
          isRequired={field.required}
          {...(hint === "" ? {} : { hint })}
          {...(error === undefined ? {} : { error })}
        >
          {(aria) =>
            field.kind === "table" ? (
              <TableInput
                field={field}
                form={form}
                texts={texts}
                isDisabled={isDisabled}
                aria={aria}
              />
            ) : (
              <ValueControl
                field={field}
                path={code}
                value={value}
                onChange={onChange}
                onLeave={(text) => form.leave(field, code, value, text)}
                texts={texts}
                name={field.label}
                isCell={false}
                isDisabled={isDisabled}
                aria={aria}
              />
            )
          }
        </Field>
        {rows.length > 0 && (
          <ul className="hd-form-fill__rows">
            {rows.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        )}
      </>
    );
  };

  return (
    <div ref={rootRef} className="hd-form-fill" data-testid={testId}>
      <PreviousBar form={form} texts={texts} isDisabled={isDisabled} />
      {sectionsOf(fields).map((section, index) => (
        <Fragment key={index}>
          {section.name !== "" && (
            <Heading level={3} size="xs">
              {section.name}
            </Heading>
          )}
          <FormGrid>
            {section.fields.map((field) => (
              <FormGridItem key={field.code} span={spanOf(field)}>
                {controlOf(field)}
              </FormGridItem>
            ))}
          </FormGrid>
        </Fragment>
      ))}
    </div>
  );
};

export type { FillPorts, FillSlot, FormFillProps };
export { FormFill };
