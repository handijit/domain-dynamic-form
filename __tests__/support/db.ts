import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import type { DataContext, DataContextOptions } from "@handijitcom/data/sqlite";
import { asQty4 } from "@handijitcom/decimal";

import type { RecordRef, Signature } from "../../lib/index";
import {
  createDynamicFormService,
  migrateDynamicFormSchema,
} from "../../lib/sqlite";
import type {
  DynamicFormService,
  DynamicFormServiceOptions,
  SubjectMover,
} from "../../lib/sqlite";
import { createEventLog } from "../../lib/testing";
import type { EventLog } from "../../lib/testing";

/** 13 November 2026, 10:00 in Istanbul. */
const NOW = Date.UTC(2026, 10, 13, 7, 0, 0);

/** A `Qty4` in tests. */
const q = asQty4;

/** A local user's id. */
const USER = "0193a3c4-7e21-7a3b-9c4d-0000000000a1";

/** Records a response belongs to or observes. */
const WORK_ORDER: RecordRef = {
  type: "workorder.work_order",
  id: "0193a3c4-7e21-7a3b-9c4d-0000000000b1",
};
const OTHER_ORDER: RecordRef = {
  type: "workorder.work_order",
  id: "0193a3c4-7e21-7a3b-9c4d-0000000000b2",
};
const VEHICLE: RecordRef = {
  type: "asset.object",
  id: "0193a3c4-7e21-7a3b-9c4d-0000000000c1",
};
const OTHER_VEHICLE: RecordRef = {
  type: "asset.object",
  id: "0193a3c4-7e21-7a3b-9c4d-0000000000c2",
};

/** A sound signature answer. */
const SIGNATURE: Signature = {
  ref: "imza-1",
  signer: "Ayşe Yılmaz",
  signedAt: "2026-11-13T08:30:00.000Z",
};

/** Whether `openForms` keeps answers in the response's own row; `together.test.ts` turns it on. */
const together = { isOn: false };

type Forms = {
  db: DatabaseSync;
  data: DataContext;
  forms: DynamicFormService & SubjectMover;
  log: EventLog;
};

/**
 * The form engine over a fresh in-memory file: the clock at `NOW` and one millisecond later at
 * each read, every event recorded by an event log.
 */
const openForms = (
  options: Omit<DynamicFormServiceOptions, "onEvent"> = {},
  context: Omit<DataContextOptions, "now"> = {}
): Forms => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  migrateDataTables(db);
  migrateDynamicFormSchema(db);
  let time = NOW;
  const data = createDataContext(db, { ...context, now: () => (time += 1) });
  const log = createEventLog();
  const forms = createDynamicFormService(data, {
    answersTogether: together.isOn,
    ...options,
    onEvent: log.onEvent,
  });
  return { db, data, forms, log };
};

export {
  NOW,
  openForms,
  OTHER_ORDER,
  OTHER_VEHICLE,
  q,
  SIGNATURE,
  together,
  USER,
  VEHICLE,
  WORK_ORDER,
};
