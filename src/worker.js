// Handles POST /api/generate. All other files are served as static assets.
import writing from "../public/data/writing.json" with { type: "json" };
import skills from "../public/data/skills.json" with { type: "json" };
import coding from "../public/data/coding.json" with { type: "json" };
import { MODEL, parseRequest, buildModelInput, parseResponse } from "./generate.js";

const tagsOf = (prompts) => [...new Set(prompts.flatMap((p) => p.tags ?? []))];
const KNOWN_TAGS = { writing: tagsOf(writing), skill: tagsOf(skills), coding: tagsOf(coding) };

// _headers does not apply to Worker responses, so set headers here.
const reply = (status, body) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/generate") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return reply(405, { error: "Use POST." });

    // Blocks other websites from calling this from their visitors' browsers.
    const origin = request.headers.get("Origin");
    if (origin !== url.origin || !request.headers.get("Content-Type")?.startsWith("application/json")) {
      return reply(403, { error: "Request not allowed." });
    }

    let settings = null;
    try {
      const text = await request.text();
      if (text.length <= 2000) settings = parseRequest(JSON.parse(text), KNOWN_TAGS);
    } catch {
      // Invalid JSON: handled below.
    }
    if (!settings) return reply(400, { error: "Invalid request." });

    // One shared counter: approximate, and kept per Cloudflare location.
    const { success } = await env.GENERATE_LIMITER.limit({ key: "generate" });
    if (!success) return reply(429, { error: "Too many requests. Wait a minute." });

    let result;
    try {
      result = await env.AI.run(MODEL, buildModelInput(settings));
    } catch (error) {
      console.error("AI request failed:", error.message);
      return reply(503, { error: "Generation failed. The daily free allowance may be used up." });
    }

    const card = parseResponse(result, settings, `generated-${crypto.randomUUID()}`);
    if (!card) return reply(502, { error: "The model gave an unusable answer. Try again." });
    return reply(200, card);
  },
};
