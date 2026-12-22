// The form engine over a program's node:sqlite file: table declarations, the migration and the
// service face. The list below IS the entry's public contract; this file holds no logic.
import { answerId } from "./sqlite/answers";
import { formOps } from "./sqlite/form-ops";
import type { FormOpsOptions } from "./sqlite/form-ops";
import { formTemplateService } from "./sqlite/form-template-service";
import type { FormTemplateServiceOptions } from "./sqlite/form-template-service";
import type { FormRequirementContext, ResponsesPart } from "./sqlite/responses";
import {
  DYNAMIC_FORM_MODULE,
  DYNAMIC_FORM_SCHEMA_SQL,
  DYNAMIC_FORM_SCHEMA_STEPS,
  DYNAMIC_FORM_SCHEMA_VERSION,
  dynamicFormSchemaVersion,
  migrateDynamicFormSchema,
} from "./sqlite/schema";
import { createDynamicFormService } from "./sqlite/service";
import type {
  DynamicFormService,
  DynamicFormServiceOptions,
} from "./sqlite/service";
import { DYNAMIC_FORM_TABLES } from "./sqlite/tables";
import type { TemplatesPart } from "./sqlite/templates";

export {
  DYNAMIC_FORM_MODULE,
  answerId,
  createDynamicFormService,
  DYNAMIC_FORM_SCHEMA_SQL,
  DYNAMIC_FORM_SCHEMA_STEPS,
  DYNAMIC_FORM_SCHEMA_VERSION,
  DYNAMIC_FORM_TABLES,
  dynamicFormSchemaVersion,
  formOps,
  formTemplateService,
  migrateDynamicFormSchema,
};
export type {
  DynamicFormService,
  DynamicFormServiceOptions,
  FormOpsOptions,
  FormRequirementContext,
  FormTemplateServiceOptions,
  ResponsesPart,
  TemplatesPart,
};
export type { SubjectMove, SubjectMover } from "./sqlite/subject-move";
