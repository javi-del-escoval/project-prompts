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

/** Turns anything read from storage into a valid history object. */
export function normalizeHistory(value) {
  return {
    seen: Array.isArray(value?.seen) ? value.seen.filter((id) => typeof id === "string") : [],
    last: typeof value?.last === "string" ? value.last : null,
  };
}
