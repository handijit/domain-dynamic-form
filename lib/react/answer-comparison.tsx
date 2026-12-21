import { Comparison } from "@handijitcom/app-kit/react";
import { compareAnswers } from "@handijitcom/domain-dynamic-form";
import type {
  Answer,
  DynamicFormTexts,
  Field,
  FieldComparison,
  TableField,
  TableRow,
} from "@handijitcom/domain-dynamic-form";
import { formatDate } from "@handijitcom/ui";
import type { ReactElement, ReactNode } from "react";

import { answerNode } from "./answer-value";
import type { AnswerPorts } from "./answer-value";
import { deltaWords, rowChange, rowWords, tableBefore } from "./change-words";
import { own } from "./own";
import { useDynamicFormTexts } from "./texts-context";
import type { PastResponse } from "./use-form-fill";

/** Props of `AnswerComparison`. */
type AnswerComparisonProps = {
  /** The responses side by side, the latest first ("son üç kart"). */
  responses: readonly PastResponse[];
  /** A side's heading; default the day it was filled. */
  titleOf?: (response: PastResponse) => string;
  ports?: AnswerPorts;
  /** The comparison's accessible name; default "Yanıtların karşılaştırması". */
  label?: string;
  testId?: string;
};

/** What two sides are compared by: a table without its empty cells, whatever columns came since. */
const rawOf = (answer: Answer | null): string => {
  if (answer === null) return "";
  const { kind, value } = answer;
  const plain =
    kind === "table"
      ? (value as readonly TableRow[]).map((row) =>
          Object.keys(row)
            .filter((code) => row[code] !== null)
            .sort()
            .map((code) => [code, row[code]])
        )
      : value;
  return JSON.stringify([kind, plain]);
};

/** A table's rows on one side: each on a line, or what became of it since the older response. */
const rowLines = (
  field: TableField,
  answer: Answer | null,
  change: FieldComparison,
  olderFields: readonly Field[],
  texts: DynamicFormTexts
): ReactNode => {
  const before = tableBefore(field, olderFields);
  const lines =
    change.previous !== null && change.rows !== null
      ? change.rows.map(
          (row) =>
            rowChange(field, before, row, texts) ??
            rowWords(field, row.current as TableRow, texts)
        )
      : ((answer?.value ?? []) as readonly TableRow[]).map((row) =>
          rowWords(field, row, texts)
        );
  return lines.length === 0 ? (
    texts.display.empty
  ) : (
    <ul className="hd-form-answer__rows">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
};

/**
 * Responses of one form side by side on app-kit's `Comparison` (the differing fields marked, "only
 * differences"): each side read with the fields it was filled on, a number with how far it moved
 * from the older response beside it, a table row by row.
 */
const AnswerComparison = ({
  responses,
  titleOf = ({ filledAt }) => formatDate(filledAt),
  ports = {},
  label,
  testId,
}: AnswerComparisonProps): ReactElement => {
  const texts = useDynamicFormTexts();
  // The latest response's fields, then those only an older one has.
  const fields = new Map<string, Field>();
  for (const response of responses)
    for (const field of response.fields)
      if (!fields.has(field.code)) fields.set(field.code, field);

  const sides = responses.map((response, index) => {
    const older = responses[index + 1];
    const changes = compareAnswers(
      response.fields,
      response.answers,
      older?.answers ?? null,
      older?.fields
    );
    const valueOf = (code: string): ReactNode => {
      const field = response.fields.find((each) => each.code === code);
      if (field === undefined) return texts.display.empty;
      const answer = own(response.answers, code);
      const change = changes.find(
        (each) => each.code === code
      ) as FieldComparison;
      if (field.kind === "table")
        return rowLines(field, answer, change, older?.fields ?? [], texts);
      if (answer === null) return texts.display.empty;
      const delta = deltaWords(field, change);
      return answerNode(
        field,
        answer,
        ports,
        texts,
        delta === "" ? "" : ` (${delta})`
      );
    };
    const codes = [...fields.keys()];
    return {
      id: response.id,
      title: titleOf(response),
      values: Object.fromEntries(codes.map((code) => [code, valueOf(code)])),
      raw: Object.fromEntries(
        codes.map((code) => [code, rawOf(own(response.answers, code))])
      ),
    };
  });

  return (
    <Comparison
      label={label ?? texts.view.comparison}
      fields={[...fields.values()].map((field) => ({
        key: field.code,
        label: field.label,
      }))}
      sides={sides}
      {...(testId === undefined ? {} : { testId })}
    />
  );
};

export type { AnswerComparisonProps };
export { AnswerComparison };
