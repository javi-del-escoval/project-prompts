// Business logic only: no DOM and no storage access.

/**
 * Picks a random prompt that has not been seen in the current cycle.
 * history is { seen: string[], last: string | null }.
 * Returns { prompt, history } without modifying the input.
 */
export function drawPrompt(prompts, history, random = Math.random) {
  if (prompts.length === 0) return { prompt: null, history };

  let seen = history.seen;
  let pool = prompts.filter((p) => !seen.includes(p.id));

  if (pool.length === 0) {
    // Cycle finished: forget only these prompts, keep the rest of the history.
    const ids = new Set(prompts.map((p) => p.id));
    seen = seen.filter((id) => !ids.has(id));
    pool = prompts;
  }

  if (pool.length > 1) pool = pool.filter((p) => p.id !== history.last);

  const prompt = pool[Math.floor(random() * pool.length)];
  return { prompt, history: { seen: [...seen, prompt.id], last: prompt.id } };
}

/**
 * filters is { maxMinutes: number | null, difficulties: string[], tags: string[] }.
 * An empty list means "no restriction". Tags match if any one of them matches.
 */
export function filterPrompts(prompts, { maxMinutes, difficulties, tags }) {
  return prompts.filter(
    (p) =>
      (maxMinutes === null || p.estimatedMinutes <= maxMinutes) &&
      (difficulties.length === 0 || difficulties.includes(p.difficulty)) &&
      (tags.length === 0 || tags.some((tag) => p.tags?.includes(tag))),
  );
}

/** Returns the ids with this one added, or removed if it was already there. */
export function toggleId(ids, id) {
  return ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
}

/** Turns anything read from storage into a list of ids. */
export function normalizeIds(value) {
  return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
}

/** The short facts shown under the title, in display order. */
export function promptDetails(prompt, categoryLabel) {
  const details = [
    categoryLabel,
    prompt.difficulty[0].toUpperCase() + prompt.difficulty.slice(1),
    `${prompt.estimatedMinutes} min`,
  ];
  if (prompt.estimatedCostUSD !== undefined) {
    details.push(prompt.estimatedCostUSD === 0 ? "Free" : `About $${prompt.estimatedCostUSD} USD`);
  }
  if (prompt.generated) details.push("AI generated");
  return details;
}

/** Everything on the card, as Markdown. */
export function toMarkdown(prompt, categoryLabel) {
  const blocks = [`## ${prompt.title}`, promptDetails(prompt, categoryLabel).join(" · "), prompt.prompt];
  if (prompt.restrictions?.length) {
    blocks.push(`### Restrictions\n\n${prompt.restrictions.map((r) => `- ${r}`).join("\n")}`);
  }
  if (prompt.tags?.length) blocks.push(`Tags: ${prompt.tags.join(", ")}`);
  return `${blocks.join("\n\n")}\n`;
}

/** Turns anything read from storage into a valid history object. */
export function normalizeHistory(value) {
  return {
    seen: normalizeIds(value?.seen),
    last: typeof value?.last === "string" ? value.last : null,
  };
}
