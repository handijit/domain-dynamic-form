import { fillText, printAnswers } from "@handijitcom/domain-dynamic-form";
import type {
  Answer,
  DynamicFormTexts,
  Field,
  TableField,
} from "@handijitcom/domain-dynamic-form";
import {
  DataTable,
  EmptyState,
  FormGrid,
  FormGridItem,
  Heading,
  ReadOnlyValue,
} from "@handijitcom/ui";
import { Fragment } from "react";
import type { ReactElement } from "react";

import { answerNode } from "./answer-value";
import type { AnswerPorts } from "./answer-value";
import { own } from "./own";
import { sectionsOf } from "./sections";
import { useDynamicFormTexts } from "./texts-context";

/** Props of `FormAnswers`. */
type FormAnswersProps = {
  /** The response's own revision's fields. */
  fields: readonly Field[];
  answers: Readonly<Record<string, Answer>>;
  ports?: AnswerPorts;
  /** Whether an unanswered field is shown, as "–". Default true. */
  isEmptyShown?: boolean;
  testId?: string;
};

/** A table answer's rows, read only. */
const AnswerTable = ({
  field,
  answer,
  texts,
}: {
  field: TableField;
  answer: Answer;
  texts: DynamicFormTexts;
}): ReactElement => {
  const table = printAnswers([field], { [field.code]: answer }, texts)[0]
    ?.table as {
    columns: readonly { code: string; label: string; isNumeric: boolean }[];
    rows: readonly (readonly string[])[];
  };
  return (
    <div className="hd-form-answer__table">
      <span className="hd-form-answer__label">{field.label}</span>
      <DataTable<readonly string[]>
        label={field.label}
        density="compact"
        rows={table.rows}
        columns={table.columns.map((column, index) => ({
          key: column.code,
          label: column.label,
          isNumeric: column.isNumeric,
          render: (row) =>
            row[index] === "" ? texts.display.empty : row[index],
        }))}
      />
    </div>
  );
};

/**
 * One response read: each field's label and its answer in words, a table with its rows, photos and
 * a signature by the program's ports, an answer out of normal marked, a note under it.
 */
const FormAnswers = ({
  fields,
  answers,
  ports = {},
  isEmptyShown = true,
  testId,
}: FormAnswersProps): ReactElement => {
  const texts = useDynamicFormTexts();
  const shown = isEmptyShown
    ? fields
    : fields.filter(({ code }) => own(answers, code) !== null);
  if (shown.length === 0) return <EmptyState title={texts.view.noAnswers} />;
  return (
    <div className="hd-form-fill" data-testid={testId}>
      {sectionsOf(shown).map((section, index) => (
        <Fragment key={index}>
          {section.name !== "" && (
            <Heading level={3} size="xs">
              {section.name}
            </Heading>
          )}
          <FormGrid>
            {section.fields.map((field) => {
              const answer = own(answers, field.code);
              const isWide =
                field.kind === "table" ||
                field.kind === "photo" ||
                (field.kind === "text" && field.multiline);
              return (
                <FormGridItem key={field.code} span={isWide ? 12 : 4}>
                  {answer !== null && field.kind === "table" ? (
                    <AnswerTable field={field} answer={answer} texts={texts} />
                  ) : (
                    <ReadOnlyValue
                      label={field.label}
                      value={
                        answer === null
                          ? null
                          : answerNode(field, answer, ports, texts)
                      }
                    />
                  )}
                  {answer !== null && answer.note !== "" && (
                    <p className="hd-form-answer__note">
                      {fillText(texts.view.note, { note: answer.note })}
                    </p>
                  )}
                </FormGridItem>
              );
            })}
          </FormGrid>
        </Fragment>
      ))}
    </div>
  );
};

export type { FormAnswersProps };
export { FormAnswers };
