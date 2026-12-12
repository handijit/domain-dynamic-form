import isPlainObject from "../helpers/is-plain-object.helper";
import type { AnswerValue, Signature } from "../types/model";

/** Whether two values are the same answer (lists in order, signatures field by field). */
const sameValue = (a: AnswerValue, b: AnswerValue): boolean => {
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => item === b[index])
    );
  if (isPlainObject(a) || isPlainObject(b)) {
    if (!isPlainObject(a) || !isPlainObject(b)) return false;
    const x = a as Signature;
    const y = b as Signature;
    return (
      x.ref === y.ref && x.signer === y.signer && x.signedAt === y.signedAt
    );
  }
  return a === b;
};

export default sameValue;
