import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";
import { server } from "./server";

// The app calls fetch("/api/..."): browsers resolve relative URLs against the page, but Node's
// fetch doesn't. Resolve them against jsdom's location so requests reach MSW like in a browser.
const nodeFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  nodeFetch(typeof input === "string" ? new URL(input, window.location.origin) : input, init);

// jsdom doesn't implement the modal methods of <dialog>; this covers what the app uses.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

// jsdom doesn't implement matchMedia either. Tests render as a wide screen: no query matches
// except min-width ones, so useIsNarrowScreen() is false.
window.matchMedia = (query: string) =>
  ({
    matches: query.includes("min-width"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

// Any request without a handler fails the test, so no test depends on an unmocked API.
// Started here and not in beforeAll: setup files run before the test file imports the app, and
// Better Auth's client keeps the global fetch it finds when it's created. Patched any later, its
// requests would skip MSW and hit the network.
server.listen({ onUnhandledFrame: "error" });
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
