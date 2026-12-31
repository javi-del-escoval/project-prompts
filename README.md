# Prompt Drawer

Draw a writing, skill learning or coding prompt. Static files plus one small Worker for AI generation. No build step, no runtime dependencies.

## Features
- Filters: time available, difficulty, and tags (any selected tag matches).
- Longer projects: coding prompts over an hour are tagged `long`. Select that tag under Filters to draw only those.
- Mark as done: done prompts are left out of draws until you unmark them or tick **Include done prompts** under Filters. Stored in this browser only.
- Copy: puts the whole card on the clipboard as Markdown. Needs `localhost` or HTTPS.
- Dark mode: follows your device until you use the toggle.
- Generate with AI: a new prompt from Llama 3.3 70B on Cloudflare Workers AI, using your filters.

## Run locally

### WAMP
1. Copy this folder to `C:\wamp64\www\prompt-drawer`.
2. Open `http://localhost/prompt-drawer/public/`.

Use `localhost`, not a custom virtual host. WAMP ignores `_headers`, so it does not apply the Content Security Policy. Generate with AI does not work under WAMP.

### Wrangler (applies `_headers`)
Requires Node.js 22.19 or later.

    npx wrangler login
    npx wrangler dev

Workers AI has no local version: Generate calls your Cloudflare account and uses its allowance. To work without logging in, run `npx wrangler dev --local` (Generate will fail; everything else works).

Open the address it prints. Opening `index.html` directly from disk does not work.

## Test

    npm test

## Set up Git (once)
Requires Git for Windows. In this folder:

    git init -b main
    git add .
    git commit -m "Phase 1"

## Apply a later patch
Save the `.patch` file in this folder, commit any changes of your own, then:

    git apply --check phase-2.patch
    git apply phase-2.patch
    git add .
    git commit -m "Phase 2"

`--check` prints nothing when the patch will apply cleanly.

## Deploy to Cloudflare Workers (free plan)
1. Push this folder to a GitHub repository.
2. In the Cloudflare dashboard, open **Workers & Pages** and choose **Create application**.
3. Import the repository.
4. Set the project name to `prompt-drawer` (same as `name` in `wrangler.jsonc`). Leave the build command empty and the deploy command as `npx wrangler deploy`.
5. Deploy. The site is served from your `workers.dev` address. Each push to the main branch redeploys it.

### Check the deployment
1. Choose each category and draw a prompt.
2. Press Copy and paste the result somewhere.
3. In the browser's developer tools (F12), open **Network**, reload, select the first request and confirm the response has a `content-security-policy` header.
4. Run **Lighthouse** (mobile) from the developer tools. Target: performance and accessibility 90 or higher.

## AI generation
- **Cost:** none on the Workers Free plan. It allows 10,000 Neurons a day (reset 00:00 UTC); requests fail after that. On the Workers Paid plan, usage above the allowance is billed.
- **Capacity:** roughly 150 prompts a day (an estimate).
- **Rate limit:** 5 per minute, shared by all visitors, counted per Cloudflare location and approximate. Change it in `wrangler.jsonc`.
- **Public access:** anyone who knows the address can use your allowance. To stop that, remove the `ai` block and redeploy, or protect the site with Cloudflare Access.
- **Not saved:** generated prompts cannot be marked as done. Copy any you want to keep.
- **Accuracy:** only the format is checked. Difficulty, time, cost and safety are the model's guesses.
- **Model:** set in `src/generate.js`. Licence: [Llama 3.3 Community License](https://github.com/meta-llama/llama-models/blob/main/models/llama3_3/LICENSE).

## Edit prompts
Prompts are in `public/data/`.

| Field | Required | Value |
|---|---|---|
| `id` | yes | unique |
| `category` | yes | `writing`, `skill` or `coding` |
| `title`, `prompt` | yes | text |
| `difficulty` | yes | `easy`, `medium` or `hard` |
| `estimatedMinutes` | yes | 1 to 240 |
| `tags` | no | list of text |
| `restrictions` | no | up to 3 |
| `estimatedCostUSD` | skill only | 0 to 10 |

Draw history and done marks are stored in your browser's `localStorage`, by prompt `id`. Clearing site data resets them. Never reuse an old `id` for a new prompt.
