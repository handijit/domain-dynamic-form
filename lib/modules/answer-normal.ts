import type { AnswerValue, Field } from "../types/model";

/**
 * Whether a kept answer is within the field's normal: a yes/no its `normal`; a choice when every
 * picked option is a normal one (when any option is); a measurement inside `lower` … `upper`
 * (each end included, an end left out open); a scale from `normalFrom` up. Null when the field
 * has no normal (a number, a text, a photo, a signature, or one without its normal set).
 */
const answerNormal = (field: Field, value: AnswerValue): boolean | null => {
  switch (field.kind) {
    case "yes_no":
      return field.normal === null ? null : value === field.normal;
    case "choice": {
      if (!field.options.some((option) => option.normal)) return null;
      const normal = new Set(
        field.options
          .filter((option) => option.normal)
          .map((option) => option.code)
      );
      const picked = typeof value === "string" ? [value] : (value as string[]);
      return picked.every((code) => normal.has(code));
    }
    case "measurement": {
      const number = value as number;
      return (
        (field.lower === null || number >= field.lower) &&
        (field.upper === null || number <= field.upper)
      );
    }
    case "scale":
      return field.normalFrom === null
        ? null
        : (value as number) >= field.normalFrom;
    default:
      return null;
  }
};

export default answerNormal;
