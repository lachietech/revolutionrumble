import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useResource } from "../src/hooks/useResource.js";
import { useAction } from "../src/hooks/useAction.js";

const originalFetch = globalThis.fetch;
let root;
let dom;

function mount(hook) {
  dom = new JSDOM('<div id="root"></div>');
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  root = createRoot(document.getElementById("root"));
  const renders = [];
  let current;
  function Probe(props) {
    current = hook(props);
    renders.push({ ...current });
    return null;
  }
  return {
    renders,
    get current() {
      return current;
    },
    async render(props = {}) {
      await act(async () => root.render(createElement(Probe, props)));
    },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = undefined;
  dom?.window.close();
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.fetch = originalFetch;
});

test("resource changes hide previous data and abort superseded requests", async () => {
  const requests = [];
  globalThis.fetch = (_url, options) => {
    const response = deferred();
    requests.push({ ...response, signal: options.signal });
    return response.promise;
  };
  const view = mount(({ url }) => useResource(url));
  await view.render({ url: "/api/first" });
  await act(async () => requests[0].resolve(Response.json({ name: "First" })));
  assert.equal(view.current.data.name, "First");

  const start = view.renders.length;
  await view.render({ url: "/api/second" });
  assert.equal(requests[0].signal.aborted, true);
  assert.ok(view.renders.slice(start).every((state) => state.data === null));
  await view.render({ url: "/api/third" });
  await act(async () => requests[2].resolve(Response.json({ name: "Third" })));
  await act(async () =>
    requests[1].resolve(Response.json({ name: "Outdated" })),
  );
  assert.equal(view.current.data.name, "Third");
});

test("resource reload and disabled URLs clear data and cancel work", async () => {
  const signals = [];
  globalThis.fetch = async (_url, { signal }) => {
    signals.push(signal);
    return Response.json({ count: signals.length });
  };
  const view = mount(({ url }) => useResource(url));
  await view.render({ url: "/api/list" });
  const reload = view.current.reload;
  await act(async () => reload());
  assert.equal(view.current.data.count, 2);
  assert.equal(view.current.reload, reload);
  await view.render({ url: null });
  assert.equal(signals.at(-1).aborted, true);
  assert.equal(view.current.data, null);
  assert.equal(view.current.loading, false);
  assert.equal(signals.length, 2);
});

test("actions prevent duplicate submissions and expose failures", async () => {
  const view = mount(() => useAction());
  await view.render();
  const run = view.current.run;
  const work = deferred();
  let calls = 0;
  let first;
  await act(async () => {
    first = run(() => {
      calls++;
      return work.promise;
    }, "Saved");
    await run(() => {
      calls++;
    });
  });
  assert.equal(calls, 1);
  assert.equal(view.current.busy, true);
  await act(async () => {
    work.resolve("result");
    await first;
  });
  assert.deepEqual(view.current.message, { type: "success", text: "Saved" });
  assert.equal(view.current.run, run);
  await act(async () =>
    run(() => {
      throw new Error("Save failed");
    }),
  );
  assert.equal(view.current.message.text, "Save failed");
  assert.equal(view.current.busy, false);
});
