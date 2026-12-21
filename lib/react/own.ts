/** A record's own value under `key`, or null: a field may be coded `constructor`. */
const own = <T>(record: Readonly<Record<string, T>>, key: string): T | null =>
  Object.hasOwn(record, key) ? (record[key] as T) : null;

export { own };
