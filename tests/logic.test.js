import { test } from "node:test";
import assert from "node:assert/strict";
import { drawPrompt, normalizeHistory } from "../public/js/logic.js";

const prompts = [{ id: "a" }, { id: "b" }, { id: "c" }];
const empty = { seen: [], last: null };

function drawMany(list, count, history = empty) {
  const ids = [];
  for (let i = 0; i < count; i++) {
    const result = drawPrompt(list, history);
    history = result.history;
    ids.push(result.prompt.id);
  }
  return ids;
}

test("shows every prompt once per cycle", () => {
  const ids = drawMany(prompts, 30);
  for (let i = 0; i < ids.length; i += 3) {
    assert.deepEqual(ids.slice(i, i + 3).sort(), ["a", "b", "c"]);
  }
});

test("never repeats immediately, including across cycles", () => {
  for (let run = 0; run < 200; run++) {
    const ids = drawMany(prompts, 12);
    ids.slice(1).forEach((id, i) => assert.notEqual(id, ids[i]));
  }
});

test("a single prompt can repeat", () => {
  assert.deepEqual(drawMany([{ id: "a" }], 3), ["a", "a", "a"]);
});

test("an empty list returns no prompt and keeps history", () => {
  assert.deepEqual(drawPrompt([], empty), { prompt: null, history: empty });
});

test("restarting a subset keeps history for other prompts", () => {
  const history = { seen: ["a", "b", "z"], last: "b" };
  const result = drawPrompt([{ id: "a" }, { id: "b" }], history);
  assert.equal(result.prompt.id, "a");
  assert.deepEqual(result.history.seen, ["z", "a"]);
});

test("bad stored values become an empty history", () => {
  for (const value of [null, undefined, 5, "x", {}, { seen: "a", last: 1 }]) {
    assert.deepEqual(normalizeHistory(value), empty);
  }
});
