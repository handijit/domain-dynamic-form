import type { Answer, AnswerValue } from "../types/model";
import isPlainObject from "./is-plain-object.helper";

/** An answer's value, whether given as an `Answer` or as the value alone. */
const answerValue = (
  answer: Answer | AnswerValue | null | undefined
): AnswerValue | null => {
  if (answer === null || answer === undefined) return null;
  if (isPlainObject(answer) && "fieldCode" in answer && "kind" in answer)
    return (answer as Answer).value;
  return answer as AnswerValue;
};

export default answerValue;
