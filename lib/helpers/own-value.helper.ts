/**
 * A record's own value under `key`, or undefined. A field code may be `constructor`, which every
 * plain object inherits: a plain lookup would read `Object` for an unanswered field.
 */
const ownValue = <T>(
  record: Readonly<Record<string, T>> | null | undefined,
  key: string
): T | undefined =>
  record !== null && record !== undefined && Object.hasOwn(record, key)
    ? record[key]
    : undefined;

export default ownValue;
