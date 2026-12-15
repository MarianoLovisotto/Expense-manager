import { z } from "zod";
import { isoDateSchema } from "./dates.js";

/**
 * Demo accounts are deleted this long after they are created. Shared so the API (cleanup) and the
 * front end (the "se borra en 24 h" notice) can't drift apart.
 */
export const DEMO_LIFETIME_HOURS = 24;

// "today" comes from the client, like everywhere else: the sample data is spread over the
// current month and the two before it, as seen from the visitor's calendar.
export const demoSeedSchema = z.object({ today: isoDateSchema });

export type DemoSeedInput = z.infer<typeof demoSeedSchema>;
