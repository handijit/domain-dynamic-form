import { createTextsContext } from "@handijitcom/app-kit/react";
import type { TextsProviderProps } from "@handijitcom/app-kit/react";
import { DYNAMIC_FORM_TEXTS } from "@handijitcom/domain-dynamic-form";
import type { DynamicFormTexts } from "@handijitcom/domain-dynamic-form";

// The one text pattern of every package (app-kit's `createTextsContext`): a provider lays a
// program's words over the provider above it, and the screens read them with
// `useDynamicFormTexts`.
const { TextsProvider, useTexts } = createTextsContext<DynamicFormTexts>(
  DYNAMIC_FORM_TEXTS,
  { name: "DynamicFormTexts" }
);

/** Props of `DynamicFormTextsProvider`: the words to replace (`texts`) and the screens below it. */
type DynamicFormTextsProviderProps = TextsProviderProps<DynamicFormTexts>;

/** Gives every form screen below it the program's texts, over those of a provider above. */
const DynamicFormTextsProvider = TextsProvider;

/** The texts of the nearest `DynamicFormTextsProvider`, or the defaults. */
const useDynamicFormTexts = (): DynamicFormTexts => useTexts();

export type { DynamicFormTextsProviderProps };
export { DynamicFormTextsProvider, useDynamicFormTexts };
