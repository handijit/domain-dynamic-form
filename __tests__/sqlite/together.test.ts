// Every test of a response again, its answers kept in its own row (`answersTogether`).
import { together } from "../support/db";

together.isOn = true;
await import("./responses.test");
await import("./prefill.test");
await import("./requirement.test");
await import("./selection.test");
await import("./subject-move.test");
await import("./events.test");
await import("./edges.test");
