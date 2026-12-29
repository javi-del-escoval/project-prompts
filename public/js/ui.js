import { drawPrompt, normalizeHistory } from "./logic.js";

const CATEGORIES = {
  writing: { label: "Writing", file: "data/writing.json" },
  skill: { label: "Skill Learning", file: "data/skills.json" },
  coding: { label: "Coding", file: "data/coding.json" },
};

const $ = (id) => document.getElementById(id);
const categoryButtons = document.querySelectorAll("[data-category]");
const drawButton = $("draw");

const prompts = {}; // loaded prompts by category
const memory = {}; // fallback when localStorage is unavailable
let active = null;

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
  const meta = [
    CATEGORIES[prompt.category].label,
    prompt.difficulty[0].toUpperCase() + prompt.difficulty.slice(1),
    `${prompt.estimatedMinutes} min`,
  ];
  if (prompt.estimatedCostUSD !== undefined) {
    meta.push(prompt.estimatedCostUSD === 0 ? "Free" : `About $${prompt.estimatedCostUSD} USD`);
  }

  $("title").textContent = prompt.title;
  $("meta").textContent = meta.join(" · ");
  $("prompt").textContent = prompt.prompt;

  const restrictions = prompt.restrictions ?? [];
  fillList($("restrictions"), restrictions);
  $("restrictions-section").hidden = restrictions.length === 0;

  const tags = prompt.tags ?? [];
  fillList($("tags"), tags);
  $("tags").hidden = tags.length === 0;

  $("card").hidden = false;
}

async function selectCategory(category) {
  if (category === active) return;
  active = category;

  for (const button of categoryButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  }
  $("card").hidden = true;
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
  drawButton.disabled = false;
  $("status").textContent = "Ready to draw.";
}

function draw() {
  const { prompt, history } = drawPrompt(prompts[active], loadHistory(active));
  if (!prompt) {
    $("status").textContent = "No prompts in this category.";
    return;
  }
  saveHistory(active, history);
  showCard(prompt);
  $("status").textContent = "";
}

for (const button of categoryButtons) {
  button.addEventListener("click", () => selectCategory(button.dataset.category));
}
drawButton.addEventListener("click", draw);
