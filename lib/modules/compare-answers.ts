import ownValue from "../helpers/own-value.helper";
import type { Answer, Field, FieldComparison } from "../types/model";
import sameValue from "./same-value";

/**
 * Each field of `fields` (the current response's revision), its current answer beside the
 * previous response's answer under the same code: whether it changed and, for numbers,
 * measurements and scales, by how much (current minus previous). An answer given to a field of
 * another type under the same code (a revision changed it) is not comparable.
 */
const compareAnswers = (
  fields: readonly Field[],
  current: Readonly<Record<string, Answer>>,
  previous: Readonly<Record<string, Answer>> | null
): FieldComparison[] =>
  fields.map((field) => {
    const now = ownValue(current, field.code) ?? null;
    const before = ownValue(previous, field.code) ?? null;
    const comparable = before === null || before.kind === field.kind;
    const changed =
      comparable &&
      (now === null || before === null
        ? now !== before
        : !sameValue(now.value, before.value));
    const numeric =
      field.kind === "number" ||
      field.kind === "measurement" ||
      field.kind === "scale";
    const difference =
      numeric && comparable && now !== null && before !== null
        ? (now.value as number) - (before.value as number)
        : null;
    // Two safe integers far apart can differ by more than a double holds exactly.
    const delta =
      difference !== null && Number.isSafeInteger(difference)
        ? difference
        : null;
    return {
      code: field.code,
      label: field.label,
      kind: field.kind,
      current: now,
      previous: before,
      comparable,
      changed,
      delta,
    };
  });

export default compareAnswers;
