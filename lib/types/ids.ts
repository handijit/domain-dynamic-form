import type { Id } from "@handijitcom/data";

// The ids of the module's records: UUIDv7 text (data contract §3), branded with the record type
// (`<short name>.<entity>`, data contract §2) so one cannot be passed for another. The brand
// lives only in the type checker.

/** A form template with its draft field list (`dynamicform_template`). */
type TemplateId = Id<"dynamicform.template">;
/** A published, unchangeable revision of a template (`dynamicform_revision`). */
type RevisionId = Id<"dynamicform.revision">;
/** One filling of a revision (`dynamicform_response`). */
type ResponseId = Id<"dynamicform.response">;

export type { ResponseId, RevisionId, TemplateId };
