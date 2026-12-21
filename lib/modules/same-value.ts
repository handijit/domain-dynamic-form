import isPlainObject from "../helpers/is-plain-object.helper";
import ownValue from "../helpers/own-value.helper";
import type { AnswerValue, Signature, TableRow } from "../types/model";

/** Whether two table rows hold the same cells; a column one of them lacks is an empty cell. */
const sameRow = (a: TableRow, b: TableRow): boolean =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((code) => {
    const x = ownValue(a, code) ?? null;
    const y = ownValue(b, code) ?? null;
    return x === null || y === null ? x === y : sameValue(x, y);
  });

/** Whether two values are the same answer (lists and rows in order, signatures field by field). */
function sameValue(a: AnswerValue, b: AnswerValue): boolean {
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item: unknown, index) => {
        const other = b[index] as unknown;
        return isPlainObject(item) && isPlainObject(other)
          ? sameRow(item as TableRow, other as TableRow)
          : item === other;
      })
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
}

export default sameValue;
