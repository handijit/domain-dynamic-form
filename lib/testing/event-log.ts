import type {
  DynamicFormEvent,
  DynamicFormEventType,
} from "@handijitcom/domain-dynamic-form";

/** The events a service told, in order, with a reader by type. */
type EventLog = {
  readonly events: DynamicFormEvent[];
  /** Pass as `onEvent`. */
  readonly onEvent: (event: DynamicFormEvent) => void;
  /** The events of one type, in order. */
  readonly of: <T extends DynamicFormEventType>(
    type: T
  ) => Extract<DynamicFormEvent, { type: T }>[];
};

/** An event log for a program's tests. */
const createEventLog = (): EventLog => {
  const events: DynamicFormEvent[] = [];
  return {
    events,
    onEvent: (event) => {
      events.push(event);
    },
    of: <T extends DynamicFormEventType>(type: T) =>
      events.filter(
        (event): event is Extract<DynamicFormEvent, { type: T }> =>
          event.type === type
      ),
  };
};

export type { EventLog };
export default createEventLog;
