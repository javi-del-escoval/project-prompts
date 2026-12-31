import {
  drawPrompt,
  filterPrompts,
  normalizeHistory,
  normalizeIds,
  promptDetails,
  toMarkdown,
  toggleId,
} from "./logic.js";

const CATEGORIES = {
  writing: { label: "Writing", file: "data/writing.json" },
  skill: { label: "Skill Learning", file: "data/skills.json" },
  coding: { label: "Coding", file: "data/coding.json" },
};

const $ = (id) => document.getElementById(id);
const categoryButtons = document.querySelectorAll("[data-category]");
const drawButton = $("draw");
const generateButton = $("generate");

const prompts = {}; // loaded prompts by category
const memory = {}; // fallback when localStorage is unavailable
let active = null;
let current = null; // prompt on the card
let request = 0; // bumped to discard a generation that is no longer wanted

function loadHistory(category) {
  try {
    const stored = localStorage.getItem(`history:${category}`);
    if (stored) return normalizeHistory(JSON.parse(stored));
  } catch {
    // Blocked storage or corrupt value: use the in-memory copy.
  }
  return normalizeHistory(memory[category]);
}

function saveHistory(category, history) {
  memory[category] = history;
  try {
    localStorage.setItem(`history:${category}`, JSON.stringify(history));
  } catch {
    // The in-memory copy still prevents repeats until reload.
  }
}

let doneMemory = []; // fallback when localStorage is unavailable

function loadDone() {
  try {
    const stored = localStorage.getItem("done");
    if (stored) return normalizeIds(JSON.parse(stored));
  } catch {
    // Blocked storage or corrupt value: use the in-memory copy.
  }
  return doneMemory;
}

// Returns false if the change will not survive a reload.
function saveDone(ids) {
  doneMemory = ids;
  try {
    localStorage.setItem("done", JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}

function showDoneButton(prompt) {
  $("done").textContent = loadDone().includes(prompt.id) ? "Unmark done" : "Mark as done";
}

function toggleDone() {
  const ids = toggleId(loadDone(), current.id);
  const saved = saveDone(ids);
  showDoneButton(current);
  const marked = ids.includes(current.id);
  $("status").textContent =
    (marked ? "Marked as done." : "No longer marked as done.") +
    (saved ? "" : " It could not be saved and will be lost on reload.");
}

function fillList(list, items) {
  list.replaceChildren(
    ...items.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    }),
  );
}

// Always textContent, never innerHTML: prompt data is treated as plain text.
function showCard(prompt) {
  $("title").textContent = prompt.title;
  $("meta").textContent = promptDetails(prompt, CATEGORIES[prompt.category].label).join(" · ");
  $("prompt").textContent = prompt.prompt;

  const restrictions = prompt.restrictions ?? [];
  fillList($("restrictions"), restrictions);
  $("restrictions-section").hidden = restrictions.length === 0;

  const tags = prompt.tags ?? [];
  fillList($("tags"), tags);
  $("tags").hidden = tags.length === 0;

  $("card").hidden = false;
  $("actions").hidden = false;
  $("copy-status").textContent = "";
  // Generated prompts are never drawn again, so marking them would do nothing.
  $("done").hidden = Boolean(prompt.generated);
  showDoneButton(prompt);
  current = prompt;
}

function hideCard() {
  $("card").hidden = true;
  $("actions").hidden = true;
  current = null;
}

function readFilters() {
  const checked = (name) =>
    [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
  const minutes = $("max-minutes").value;
  return {
    maxMinutes: minutes ? Number(minutes) : null,
    difficulties: checked("difficulty"),
    tags: checked("tag"),
  };
}

function resetFilters() {
  $("max-minutes").value = "";
  for (const input of $("filters").querySelectorAll("input")) input.checked = false;
  $("clear-filters").hidden = true;
}

function showTagOptions(list) {
  const tags = [...new Set(list.flatMap((p) => p.tags ?? []))].sort();
  $("tag-options").replaceChildren(
    ...tags.map((tag) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "tag";
      input.value = tag;
      label.append(input, ` ${tag}`);
      return label;
    }),
  );
  $("tag-filter").hidden = tags.length === 0;
}

// Updates the message and Clear button, and returns the eligible prompts.
function checkFilters() {
  const filters = readFilters();
  const matching = filterPrompts(prompts[active], filters);
  const done = $("include-done").checked ? [] : loadDone();
  const eligible = matching.filter((p) => !done.includes(p.id));
  const hidden = matching.length - eligible.length;
  const { maxMinutes, difficulties, tags } = filters;
  const filtered = maxMinutes !== null || difficulties.length > 0 || tags.length > 0;

  $("clear-filters").hidden = !filtered;
  let message;
  if (matching.length === 0) {
    message = filtered ? "No prompts match these filters." : "No prompts in this category.";
  } else if (eligible.length === 0) {
    message = "All matching prompts are done. To draw them again, open Filters and include done prompts.";
  } else {
    message = "Ready to draw.";
    if (filtered) message = eligible.length === 1 ? "1 prompt matches." : `${eligible.length} prompts match.`;
    if (hidden > 0) message += ` ${hidden} done hidden.`;
  }
  $("status").textContent = message;
  return eligible;
}

async function selectCategory(category) {
  if (category === active) return;
  active = category;

  for (const button of categoryButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  }
  request++;
  generateButton.disabled = true;
  hideCard();
  resetFilters();
  $("filters").hidden = true;
  drawButton.disabled = true;
  $("status").textContent = "Loading…";

  try {
    if (!prompts[category]) {
      const response = await fetch(CATEGORIES[category].file);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      prompts[category] = await response.json();
    }
  } catch {
    if (category !== active) return;
    active = null; // allow the same button to retry
    $("status").textContent = "Could not load prompts. Select the category to retry.";
    return;
  }

  if (category !== active) return; // another category was chosen meanwhile
  showTagOptions(prompts[category]);
  $("filters").hidden = false;
  drawButton.disabled = false;
  generateButton.disabled = false;
  checkFilters();
}

function draw() {
  request++;
  generateButton.disabled = false;
  const eligible = checkFilters();
  const { prompt, history } = drawPrompt(eligible, loadHistory(active));
  if (!prompt) {
    hideCard();
    return;
  }
  saveHistory(active, history);
  showCard(prompt);
  $("status").textContent = eligible.length === 1 ? "Only one prompt matches." : "";
}

async function generate() {
  const id = ++request;
  generateButton.disabled = true;
  $("status").textContent = "Generating…";

  let card = null;
  let message = "Generation is unavailable. Use Draw prompt.";
  try {
    const response = await fetch("api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: active, ...readFilters() }),
      signal: AbortSignal.timeout(30000),
    });
    const body = await response.json();
    if (response.ok) card = body;
    else message = `${body.error} You can still use Draw prompt.`;
  } catch {
    // Offline, timed out, or a host without the Worker (such as WAMP).
  }

  if (id !== request) return; // the user drew or changed category meanwhile
  generateButton.disabled = false;
  if (card) showCard(card);
  $("status").textContent = card ? "Generated." : message;
}

async function copy() {
  const prompt = current;
  $("copy-status").textContent = "";
  let message;
  try {
    await navigator.clipboard.writeText(toMarkdown(prompt, CATEGORIES[prompt.category].label));
    message = "Copied.";
  } catch {
    message = "Copy failed. Use localhost or HTTPS, or select the text.";
  }
  if (prompt === current) $("copy-status").textContent = message;
}

for (const button of categoryButtons) {
  button.addEventListener("click", () => selectCategory(button.dataset.category));
}
drawButton.addEventListener("click", draw);
generateButton.addEventListener("click", generate);
$("filters").addEventListener("change", checkFilters);
$("clear-filters").addEventListener("click", () => {
  resetFilters();
  checkFilters();
  drawButton.focus(); // the Clear button is now hidden
});
$("copy").addEventListener("click", copy);
$("done").addEventListener("click", toggleDone);
