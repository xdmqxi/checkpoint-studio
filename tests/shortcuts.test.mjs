import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { once } from "node:events";
import {
  defaults,
  conflict,
  actionFor,
  editorKeys,
  keyFor,
} from "../src/shortcuts.mjs";
import hotkeys from "../electron/hotkeys.cjs";
import encoder from "../electron/export.cjs";

test("shortcuts can be rebound and disabled, respect typing and reject duplicates", () => {
  for (const id of Object.keys(defaults))
    assert.equal(conflict(defaults, id, defaults[id]), "");
  assert.equal(actionFor(editorKeys, defaults, { key: "m" }), "marker");
  const keys = { ...defaults, marker: "Control+J", play: "" };
  assert.equal(
    actionFor(editorKeys, keys, { key: "j", ctrlKey: true }),
    "marker",
  );
  assert.ok(!actionFor(editorKeys, keys, { key: " " }));
  assert.ok(
    !actionFor(editorKeys, keys, {
      key: "j",
      ctrlKey: true,
      target: { closest: () => true },
    }),
  );
  assert.ok(conflict(keys, "cut", "Control+J"));
  assert.ok(conflict(keys, "pause", "A"));
  assert.equal(keyFor({ key: "ArrowRight", shiftKey: true }), "Shift+Right");
});
test("global controls register once, handle collisions and are released on stop", () => {
  const calls = [],
    keys = new Map();
  const h = hotkeys(
    {
      register: (k, f) => {
        if (k === defaults.pause) return false;
        keys.set(k, f);
        return true;
      },
      unregister: (k) => keys.delete(k),
    },
    (m) => calls.push(m),
  );
  h.update({ status: "recording", shortcuts: defaults });
  h.update({ status: "paused", shortcuts: defaults });
  assert.deepEqual(calls, [{ action: "hotkeyStatus", unavailable: ["pause"] }]);
  keys.get(defaults.record)();
  assert.equal(calls.at(-1).action, "stop");
  h.update({ status: "idle" });
  assert.equal(keys.size, 0);
});
test("read progress even inside a single clip across split stdout chunks", async () => {
  const stream = Readable.from([
    "out_time_u",
    "s=1240000\r\nout_time_us=N/A\nout_time_us=300",
    "0000\nprogress=end\n",
  ]);
  const values = [];
  encoder.followProgress(stream, (t) => values.push(t));
  await once(stream, "end");
  assert.deepEqual(values, [1.24, 3]);
});
