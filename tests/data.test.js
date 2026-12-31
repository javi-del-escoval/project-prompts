import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FILES = { writing: "writing.json", skill: "skills.json", coding: "coding.json" };
const FIELDS = [
  "id", "category", "title", "prompt", "difficulty", "estimatedMinutes",
  "tags", "restrictions", "estimatedCostUSD",
];

const data = Object.entries(FILES).map(([category, file]) => ({
  category,
  file,
  prompts: JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), "utf8")),
}));

const isText = (value) => typeof value === "string" && value.trim() !== "";
const isTextList = (value) => Array.isArray(value) && value.every(isText);

for (const { category, file, prompts } of data) {
  test(`${file} has valid prompts`, () => {
    assert.ok(Array.isArray(prompts) && prompts.length > 0, "must be a non-empty list");

    for (const p of prompts) {
      const where = `${file}: ${p.id ?? JSON.stringify(p)}`;
      for (const key of Object.keys(p)) assert.ok(FIELDS.includes(key), `${where}: unknown field ${key}`);
      for (const key of ["id", "title", "prompt"]) assert.ok(isText(p[key]), `${where}: ${key}`);
      assert.equal(p.category, category, `${where}: category`);
      assert.ok(["easy", "medium", "hard"].includes(p.difficulty), `${where}: difficulty`);

      const minutes = p.estimatedMinutes;
      assert.ok(Number.isInteger(minutes) && minutes >= 1 && minutes <= 240, `${where}: estimatedMinutes`);

      if (p.tags !== undefined) assert.ok(isTextList(p.tags), `${where}: tags`);
      if (p.restrictions !== undefined) {
        assert.ok(isTextList(p.restrictions) && p.restrictions.length <= 3, `${where}: restrictions`);
      }

      const cost = p.estimatedCostUSD;
      if (category === "skill") {
        assert.ok(typeof cost === "number" && cost >= 0 && cost <= 10, `${where}: estimatedCostUSD`);
      } else {
        assert.equal(cost, undefined, `${where}: estimatedCostUSD is for skill prompts only`);
      }
    }
  });
}

test("ids, titles and prompt texts are unique across all files", () => {
  const all = data.flatMap((d) => d.prompts);
  for (const key of ["id", "title", "prompt"]) {
    const values = all.map((p) => p[key].trim().toLowerCase());
    const duplicates = values.filter((value, i) => values.indexOf(value) !== i);
    assert.deepEqual(duplicates, [], `duplicate ${key}`);
  }
});
