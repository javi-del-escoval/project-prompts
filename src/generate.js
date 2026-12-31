// Pure logic for AI generation: request checks, model input and output checks.

export const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const DIFFICULTIES = ["easy", "medium", "hard"];
const MINUTES = [15, 30, 60, 120, 180, 240];
// With no time chosen, only coding may get a session longer than two hours.
const usualMinutes = (category) => (category === "coding" ? MINUTES : MINUTES.filter((m) => m <= 120));

const GUIDANCE = {
  writing: "A creative or non-fiction writing exercise.",
  skill: "A practical skill to learn by doing, safe to try at home, needing at most 10 USD of materials.",
  coding:
    "A small one-off programming project. Prefer Python or React, but sometimes choose something unfamiliar to the learner.",
};

const pick = (list, random) => list[Math.floor(random() * list.length)];

/**
 * Turns an untrusted request body into generation settings, or null if invalid.
 * Only values from fixed lists get through, so no free text reaches the model.
 */
export function parseRequest(body, knownTags, random = Math.random) {
  const { category, maxMinutes = null, difficulties = [], tags = [] } = body ?? {};
  if (!Object.hasOwn(GUIDANCE, category)) return null;
  if (maxMinutes !== null && !MINUTES.includes(maxMinutes)) return null;
  if (!Array.isArray(difficulties) || !difficulties.every((d) => DIFFICULTIES.includes(d))) return null;
  if (!Array.isArray(tags) || !tags.every((t) => knownTags[category].includes(t))) return null;

  return {
    category,
    difficulty: pick(difficulties.length ? difficulties : DIFFICULTIES, random),
    estimatedMinutes: maxMinutes ?? pick(usualMinutes(category), random),
    tag: tags.length ? pick(tags, random) : null,
  };
}

export function buildModelInput({ category, difficulty, estimatedMinutes, tag }) {
  const properties = {
    title: { type: "string" },
    prompt: { type: "string" },
    restrictions: { type: "array", items: { type: "string" } },
  };
  const required = ["title", "prompt", "restrictions"];
  if (category === "skill") {
    properties.estimatedCostUSD = { type: "number" };
    required.push("estimatedCostUSD");
  }

  const request = [
    `Kind: ${GUIDANCE[category]}`,
    `Difficulty: ${difficulty}`,
    `Time available: ${estimatedMinutes} minutes`,
    tag ? `Theme: ${tag}` : null,
  ].filter(Boolean);

  return {
    messages: [
      {
        role: "system",
        content:
          "You write one short practice prompt for a university student. " +
          "Give a title of at most 6 words, a prompt of 1 to 3 sentences and 1 to 3 short restrictions. " +
          "It must be finishable in the time given without using AI tools. " +
          "Plain text only, no Markdown. Reply in English with JSON.",
      },
      { role: "user", content: request.join("\n") },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { type: "object", properties, required },
    },
    max_tokens: 400,
    temperature: 0.9,
  };
}

const cleanText = (value, max) => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= max ? text : null;
};

/** Returns a card-ready prompt, or null if the model's answer is unusable. */
export function parseResponse(result, settings, id) {
  let data = result?.response;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }

  const title = cleanText(data?.title, 80);
  const prompt = cleanText(data?.prompt, 600);
  if (!title || !prompt || !Array.isArray(data.restrictions) || data.restrictions.length > 3) return null;
  const restrictions = data.restrictions.map((r) => cleanText(r, 150));
  if (restrictions.includes(null)) return null;

  const { category, difficulty, estimatedMinutes, tag } = settings;
  const card = {
    id,
    category,
    title,
    prompt,
    difficulty,
    estimatedMinutes,
    restrictions,
    tags: tag ? [tag] : [],
    generated: true,
  };

  if (category === "skill") {
    const cost = data.estimatedCostUSD;
    if (typeof cost !== "number" || !(cost >= 0 && cost <= 10)) return null;
    card.estimatedCostUSD = cost;
  }
  return card;
}
