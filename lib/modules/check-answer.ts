import { isInstant } from "@handijitcom/data";

import { LIMITS } from "../constants/dynamic-form.constants";
import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type { DynamicFormTexts } from "../constants/texts.constants";
import isPlainObject from "../helpers/is-plain-object.helper";
import stepOf from "../helpers/step-of.helper";
import type { AnswerValue, Field, Signature } from "../types/model";
import fillText from "./fill-text";
import formatNumber from "./format-number";

/** What reading one answer gives: the value to keep (null clears it), or the sentence. */
type AnswerCheck =
  | { readonly ok: true; readonly value: AnswerValue | null }
  | { readonly ok: false; readonly message: string };

const refuse = (message: string): AnswerCheck => ({ ok: false, message });
const keep = (value: AnswerValue | null): AnswerCheck => ({ ok: true, value });

/** A list of distinct, non-empty texts of at most `max` characters each, or null. */
const textList = (value: unknown, max: number): string[] | null => {
  if (!Array.isArray(value)) return null;
  const list: string[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== "string") return null;
    const trimmed = item.trim();
    if (trimmed === "" || trimmed.length > max || list.includes(trimmed))
      return null;
    list.push(trimmed);
  }
  return list;
};

/**
 * One answer to `field` read and checked: the value to keep (trimmed text, a list in the order
 * given), null to clear it (null, a text empty after trimming, an empty list), or the sentence
 * that refuses it. A number outside the field's `min` … `max` is refused; a measurement outside
 * its normal band is kept and marked out of normal (`answerNormal`).
 */
const checkAnswer = (
  field: Field,
  raw: unknown,
  texts: DynamicFormTexts = DYNAMIC_FORM_TEXTS
): AnswerCheck => {
  const t = texts.answers;
  const label = field.label;
  if (raw === null || raw === undefined) return keep(null);
  switch (field.kind) {
    case "yes_no":
      return typeof raw === "boolean"
        ? keep(raw)
        : refuse(fillText(t.yesNo, { label }));
    case "choice": {
      const codes = new Set(field.options.map((option) => option.code));
      if (!field.multiple) {
        if (Array.isArray(raw)) {
          if (raw.length === 0) return keep(null);
          return refuse(fillText(t.choiceSingle, { label }));
        }
        return typeof raw === "string" && codes.has(raw)
          ? keep(raw)
          : refuse(fillText(t.choiceUnknown, { label }));
      }
      if (
        !Array.isArray(raw) ||
        !raw.every((code) => codes.has(code as string))
      )
        return refuse(fillText(t.choiceUnknown, { label }));
      if (new Set(raw).size !== raw.length)
        return refuse(fillText(t.choiceDuplicate, { label }));
      // The options' order, whatever order they were ticked in: one spelling per answer.
      const picked = field.options
        .map((option) => option.code)
        .filter((code) => raw.includes(code));
      return keep(picked.length === 0 ? null : picked);
    }
    case "number":
    case "measurement": {
      if (!Number.isSafeInteger(raw))
        return refuse(fillText(t.number, { label }));
      const value = raw as number;
      if (value % stepOf(field.decimals) !== 0)
        return refuse(
          fillText(t.precision, { label, decimals: field.decimals })
        );
      if (field.min !== null && value < field.min)
        return refuse(
          fillText(t.belowMin, { label, min: formatNumber(field.min) })
        );
      if (field.max !== null && value > field.max)
        return refuse(
          fillText(t.aboveMax, { label, max: formatNumber(field.max) })
        );
      return keep(value);
    }
    case "scale":
      return Number.isInteger(raw) &&
        (raw as number) >= field.min &&
        (raw as number) <= field.max
        ? keep(raw as number)
        : refuse(fillText(t.scale, { label, min: field.min, max: field.max }));
    case "text": {
      if (typeof raw !== "string") return refuse(fillText(t.text, { label }));
      const trimmed = raw.trim();
      if (trimmed.length > field.maxLength)
        return refuse(fillText(t.textTooLong, { label, max: field.maxLength }));
      return keep(trimmed === "" ? null : trimmed);
    }
    case "photo": {
      const list = textList(raw, LIMITS.ref);
      if (list === null)
        return refuse(fillText(t.photos, { label, max: LIMITS.ref }));
      if (list.length > field.maxCount)
        return refuse(
          fillText(t.tooManyPhotos, { label, max: field.maxCount })
        );
      return keep(list.length === 0 ? null : list);
    }
    case "signature": {
      if (!isPlainObject(raw)) return refuse(fillText(t.signature, { label }));
      const { ref, signer, signedAt } = raw;
      const sound =
        typeof ref === "string" &&
        ref.trim() !== "" &&
        ref.trim().length <= LIMITS.ref &&
        typeof signer === "string" &&
        signer.trim() !== "" &&
        signer.trim().length <= LIMITS.signer &&
        isInstant(signedAt);
      if (!sound) return refuse(fillText(t.signature, { label }));
      const signature: Signature = {
        ref: ref.trim(),
        signer: signer.trim(),
        signedAt,
      };
      return keep(signature);
    }
  }
};

export type { AnswerCheck };
export default checkAnswer;
