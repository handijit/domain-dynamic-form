import { answerText, fillText } from "@handijitcom/domain-dynamic-form";
import type {
  Answer,
  DynamicFormTexts,
  Field,
  PhotoField,
  Signature,
  SignatureField,
} from "@handijitcom/domain-dynamic-form";
import { formatDate, StatusBadge } from "@handijitcom/ui";
import type { ReactNode } from "react";

/** How the program draws the photos and the signature it keeps; words stand in without them. */
type AnswerPorts = {
  readonly photo?: (refs: readonly string[], field: PhotoField) => ReactNode;
  readonly signature?: (
    signature: Signature,
    field: SignatureField
  ) => ReactNode;
};

/** An answer as it is read: its words, a picture by the program's port, out of normal marked. */
const answerNode = (
  field: Field,
  { value, normal }: Answer,
  ports: AnswerPorts,
  texts: DynamicFormTexts,
  /** What stands after the words ("(+10 g)"). */
  after = ""
): ReactNode => {
  if (field.kind === "photo") {
    const refs = value as readonly string[];
    return (
      ports.photo?.(refs, field) ??
      fillText(texts.view.photos, { count: refs.length })
    );
  }
  if (field.kind === "signature") {
    const signature = value as Signature;
    return (
      ports.signature?.(signature, field) ??
      fillText(texts.view.signed, {
        signer: signature.signer,
        date: formatDate(signature.signedAt),
      })
    );
  }
  return (
    <span className="hd-form-answer">
      <span className="hd-form-answer__words">
        {answerText(field, value, texts)}
        {after}
      </span>
      {normal === false && (
        <StatusBadge tone="danger">{texts.view.outOfNormal}</StatusBadge>
      )}
    </span>
  );
};

export type { AnswerPorts };
export { answerNode };
