import { canonicalJson, idTime, uuidV7From } from "@handijitcom/data";
import type { Row } from "@handijitcom/data";
import { sha256Hex } from "@handijitcom/data/sqlite";

import { answerNormal } from "@handijitcom/domain-dynamic-form";
import type {
  Answer,
  AnswerValue,
  Field,
  FieldKind,
} from "@handijitcom/domain-dynamic-form";

import { parseJson } from "./context";

/**
 * The id of a response's answer to a field: derived from the two, so the same answer written on
 * two nodes is one row a sync merges field by field. The seed keeps 0.1's spelling (with
 * `plain`), so an answer's id is the one it always was.
 */
const answerId = (responseId: string, code: string): string => {
  const hex = sha256Hex(`hj-dynamicform-answer-v1|plain|${responseId}|${code}`);
  const bytes = new Uint8Array(10);
  for (let index = 0; index < 10; index += 1)
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return uuidV7From(idTime(responseId), bytes);
};

/** An answer's value as the table's columns keep it. */
const columnsOf = (
  kind: FieldKind,
  value: AnswerValue
): Record<string, string | number | null> => {
  const columns: Record<string, string | number | null> = {
    value_bool: null,
    value_number: null,
    value_int: null,
    value_text: null,
    value_json: null,
  };
  switch (kind) {
    case "yes_no":
      columns.value_bool = value === true ? 1 : 0;
      break;
    case "number":
    case "measurement":
      columns.value_number = value as number;
      break;
    case "scale":
      columns.value_int = value as number;
      break;
    case "text":
      columns.value_text = value as string;
      break;
    case "choice":
      if (typeof value === "string") columns.value_text = value;
      else columns.value_json = canonicalJson(value);
      break;
    default:
      columns.value_json = canonicalJson(value);
  }
  return columns;
};

/** An answer row's value; undefined when the row holds none this version can read. */
const storedValue = (row: Row): AnswerValue | undefined => {
  switch (row.kind as FieldKind) {
    case "yes_no":
      return row.value_bool === null ? undefined : row.value_bool === 1;
    case "number":
    case "measurement":
      return (row.value_number as number | null) ?? undefined;
    case "scale":
      return (row.value_int as number | null) ?? undefined;
    case "text":
      return (row.value_text as string | null) ?? undefined;
    case "choice":
      return (
        (row.value_text as string | null) ??
        (parseJson(row.value_json) as AnswerValue | undefined)
      );
    default:
      return (parseJson(row.value_json) as AnswerValue | null) ?? undefined;
  }
};

/** An answer in the response's own row: `[value]`, or `[value, note]`. */
type PackedAnswer = readonly [value: AnswerValue, note?: string];

/** The answers of a response as its `answers` column keeps them. */
const packAnswers = (answers: Readonly<Record<string, Answer>>): string =>
  canonicalJson(
    Object.fromEntries(
      Object.values(answers).map(({ fieldCode, value, note }) => [
        fieldCode,
        note === "" ? [value] : [value, note],
      ])
    )
  );

/**
 * The `answers` column read back. The kind and the normal mark are the field's: a response stays
 * bound to its revision, and a revision never changes.
 */
const unpackAnswers = (
  json: unknown,
  fields: readonly Field[]
): Record<string, Answer> => {
  const packed = new Map(
    Object.entries(parseJson(json) as Record<string, PackedAnswer>)
  );
  const answers: Record<string, Answer> = {};
  for (const field of fields) {
    const kept = packed.get(field.code);
    if (kept === undefined) continue;
    const [value, note = ""] = kept;
    answers[field.code] = {
      fieldCode: field.code,
      kind: field.kind,
      value,
      normal: answerNormal(field, value),
      note,
    };
  }
  return answers;
};

export { answerId, columnsOf, packAnswers, storedValue, unpackAnswers };
