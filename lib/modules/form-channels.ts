import type { ChannelAccess } from "@handijitcom/engine-kit";

/** What the form operations do (`formOps`), each a channel of its own. */
type FormAction =
  | "publish"
  | "getFields"
  | "saveFields"
  | "match"
  | "start"
  | "answer"
  | "previous"
  | "prefill";

const ACTIONS: Readonly<
  Record<FormAction, { readonly name: string; readonly access: ChannelAccess }>
> = Object.freeze({
  publish: { name: "template.publish", access: "write" },
  getFields: { name: "template.fields.get", access: "read" },
  saveFields: { name: "template.fields.save", access: "write" },
  match: { name: "template.match", access: "read" },
  start: { name: "response.start", access: "write" },
  answer: { name: "response.answer", access: "write" },
  previous: { name: "response.previous", access: "read" },
  prefill: { name: "response.prefill", access: "read" },
});

/** The channel of each form operation under an engine's prefix (`forms` → `forms.response.start`). */
const formChannels = (prefix = "forms"): Readonly<Record<FormAction, string>> =>
  Object.freeze(
    Object.fromEntries(
      Object.entries(ACTIONS).map(([action, { name }]) => [
        action,
        `${prefix}.${name}`,
      ])
    ) as Record<FormAction, string>
  );

/**
 * The access of each form channel, for an engine's channel list
 * (`engineChannels({ operations: { ...formOperations(), … } })`).
 */
const formOperations = (
  prefix = "forms"
): Readonly<Record<string, ChannelAccess>> =>
  Object.freeze(
    Object.fromEntries(
      Object.values(ACTIONS).map(({ name, access }) => [
        `${prefix}.${name}`,
        access,
      ])
    )
  );

export type { FormAction };
export { formChannels, formOperations };
