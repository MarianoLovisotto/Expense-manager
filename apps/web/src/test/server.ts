import { setupServer } from "msw/node";

// MSW intercepts fetch at the network level: tests go through the real apiFetch and the Zod
// validation of responses. Each test registers the handlers it needs with server.use().
export const server = setupServer();
