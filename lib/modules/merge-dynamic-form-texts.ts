import { DYNAMIC_FORM_TEXTS } from "../constants/texts.constants";
import type {
  DynamicFormTextOverrides,
  DynamicFormTexts,
} from "../constants/texts.constants";

/** The sentences with a program's replacements over them. */
const mergeDynamicFormTexts = (
  overrides: DynamicFormTextOverrides = {}
): DynamicFormTexts => {
  const merged: Record<string, Record<string, string>> = {};
  for (const [group, sentences] of Object.entries(DYNAMIC_FORM_TEXTS))
    merged[group] = {
      ...sentences,
      ...(overrides[group as keyof DynamicFormTexts] as Record<string, string>),
    };
  return merged as DynamicFormTexts;
};

export default mergeDynamicFormTexts;
