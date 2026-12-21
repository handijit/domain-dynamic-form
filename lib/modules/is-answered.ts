import type { AnswerValue, TableRow } from "../types/model";

/**
 * Whether a value counts as answered: anything but null, an empty text, an empty list or a table
 * whose every cell is empty.
 */
const isAnswered = (value: AnswerValue | null): boolean => {
  if (value === null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value))
    return (value as readonly (string | TableRow)[]).some(
      (item) =>
        typeof item === "string" ||
        Object.values(item).some((cell) => isAnswered(cell ?? null))
    );
  return true;
};

export default isAnswered;
