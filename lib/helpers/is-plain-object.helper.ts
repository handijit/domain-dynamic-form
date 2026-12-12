/** Whether a value is a plain object (not null, not an array). */
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export default isPlainObject;
