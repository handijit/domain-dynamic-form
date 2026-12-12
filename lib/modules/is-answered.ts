import type { AnswerValue } from "../types/model";

/** Whether a value counts as answered: anything but null, an empty text or an empty list. */
const isAnswered = (value: AnswerValue | null): boolean => {
  if (value === null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  return true;
};

export default isAnswered;
