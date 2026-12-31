import { test } from "node:test";
import assert from "node:assert/strict";
import {
  drawPrompt,
  filterPrompts,
  normalizeHistory,
  normalizeIds,
  toMarkdown,
  toggleId,
} from "../public/js/logic.js";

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

const catalogue = [
  { id: "a", estimatedMinutes: 15, difficulty: "easy", tags: ["x"] },
  { id: "b", estimatedMinutes: 60, difficulty: "hard", tags: ["y", "z"] },
  { id: "c", estimatedMinutes: 30, difficulty: "medium" },
];
const none = { maxMinutes: null, difficulties: [], tags: [] };
const matching = (filters) => filterPrompts(catalogue, { ...none, ...filters }).map((p) => p.id);

test("filters by time, difficulty and any tag", () => {
  assert.deepEqual(matching({}), ["a", "b", "c"]);
  assert.deepEqual(matching({ maxMinutes: 30 }), ["a", "c"]);
  assert.deepEqual(matching({ difficulties: ["easy", "hard"] }), ["a", "b"]);
  assert.deepEqual(matching({ tags: ["x", "z"] }), ["a", "b"]);
  assert.deepEqual(matching({ maxMinutes: 15, difficulties: ["hard"] }), []);
});

test("Markdown includes every card field", () => {
  const prompt = {
    title: "T", prompt: "Do it.", difficulty: "easy", estimatedMinutes: 15,
    estimatedCostUSD: 0, restrictions: ["One", "Two"], tags: ["x", "y"],
  };
  assert.equal(
    toMarkdown(prompt, "Skill Learning"),
    "## T\n\nSkill Learning · Easy · 15 min · Free\n\nDo it.\n\n### Restrictions\n\n- One\n- Two\n\nTags: x, y\n",
  );
});

test("Markdown omits absent optional fields", () => {
  const prompt = { title: "T", prompt: "Do it.", difficulty: "hard", estimatedMinutes: 60 };
  assert.equal(toMarkdown(prompt, "Coding"), "## T\n\nCoding · Hard · 60 min\n\nDo it.\n");
});

test("toggling an id adds it, then removes it, without changing the input", () => {
  const ids = ["a"];
  assert.deepEqual(toggleId(ids, "b"), ["a", "b"]);
  assert.deepEqual(toggleId(ids, "a"), []);
  assert.deepEqual(ids, ["a"]);
});

test("bad stored done values are ignored", () => {
  for (const value of [null, {}, "a", 3]) assert.deepEqual(normalizeIds(value), []);
  assert.deepEqual(normalizeIds(["a", 1, null]), ["a"]);
});
