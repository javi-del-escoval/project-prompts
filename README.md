# Prompt Drawer

Draw a writing, skill learning or coding prompt. Static site: no build step, no runtime dependencies.

## Features
- Filters: time available, difficulty, and tags (any selected tag matches).
- Mark as done: done prompts are left out of draws until you unmark them or tick **Include done prompts** under Filters. Stored in this browser only.
- Copy: puts the whole card on the clipboard as Markdown. Needs `localhost` or HTTPS.
- Dark mode: follows your device until you use the toggle.

## Run locally

### WAMP
1. Copy this folder to `C:\wamp64\www\prompt-drawer`.
2. Open `http://localhost/prompt-drawer/public/`.

Use `localhost`, not a custom virtual host. WAMP ignores `_headers`, so it does not apply the Content Security Policy.

### Wrangler (applies `_headers`)
Requires Node.js 22.19 or later.

    npx wrangler dev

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

## Edit prompts
Prompts are in `public/data/`.

| Field | Required | Value |
|---|---|---|
| `id` | yes | unique |
| `category` | yes | `writing`, `skill` or `coding` |
| `title`, `prompt` | yes | text |
| `difficulty` | yes | `easy`, `medium` or `hard` |
| `estimatedMinutes` | yes | 1 to 120 |
| `tags` | no | list of text |
| `restrictions` | no | up to 3 |
| `estimatedCostUSD` | skill only | 0 to 10 |

Draw history and done marks are stored in your browser's `localStorage`, by prompt `id`. Clearing site data resets them. Never reuse an old `id` for a new prompt.
