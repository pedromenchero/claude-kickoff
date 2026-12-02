# Kickoff

A single static page that turns a few plain-language answers into **one prompt** you paste into Claude Code in your project folder, empty or not. Claude looks at the folder first: with no code it proposes a tech stack, and with code it reads the stack already in use. Either way it waits for your approval, and then creates:

- `CLAUDE.md`: the workflow, the rules for the main conversation and which agent does which kind of work. It stays short: the rules for one kind of work live in that agent's file
- `.claude/settings.json`: the model for the main conversation, auto-compaction at about 500,000 tokens, no Claude co-author line on commits, and a few narrow rules that stop Claude reading dependency folders, build output and lock files by accident
- `.claude/agents/*.md`: one agent per kind of work, each with its own model and its own rules (how a task is tested, what a review checks, how a feature is committed)
- `DESIGN.md`: the design rules, in the DESIGN.md format that tools like Impeccable read. The first approved mockup fills it in, and later features add to it.
- `GLOSSARY.md`: the project's own terms, grouped by area, each with a short description of what it means in this project. Claude keeps it up to date without asking you about each term: a feature's plan lists the terms it adds or changes, and approving the plan approves them.
- a git repository, connected to the remote URL you give (Claude never creates one). Commits, merges and pushes are always made as you, never as a model or an agent.
- a **visual direction** you pick: before the first mockup, Claude shows three different looks side by side (palette, typefaces, spacing, motion), and only the one you choose is built.
- a **UI kit** page: the first approved mockup also produces one page or screen that shows every token and base component. Later mockups and features are built only from it, and a component it lacks needs your approval first.
- a **branch per feature**: no feature is built on the main branch. You validate each one on a test server, never in production, and once you say it is good Claude commits and merges it.

Other rules: `CLAUDE.md` and the agent files change only with your approval, Claude keeps its messages short once brainstorming ends, and docs never repeat what the code already explains. You judge the look of each feature yourself when you validate it: the *UI review per feature* rule is off by default, because a visual review by an agent costs a lot. Turned on, a UI reviewer checks every change in a real browser through the Playwright CLI and reports only what is wrong. Web apps also get one end-to-end test per main user flow, written from what the CLI records. Three options: *Should we enforce YAGNI?* and *Merge a feature as soon as you validate it?* (on by default) on the Working rules step, and on the Models step whether you approve designs yourself or a `design-approver` agent does it for you.

A *Designed, not default* rule (one focal point per screen, every state designed, nothing left at a default look) gives you, and the UI reviewer when it is on, something to judge the look of each changed screen against. Some answers become rules on their own: strict accessibility, light *and* dark mode, more than one interface language, and personal data or payments each add a rule and a reviewer check. Terminal apps (CLI, Terminal UI) skip the questions that don't fit them (who can reach it, light or dark) and get terminal versions of the rules instead; a Terminal UI also gets a screen-size rule, and a CLI-only app has no UI kit page.

**Making a game?** Pick *Game* on the *Project* step. The questions change to fit: the core loop instead of day-one jobs; 2D or 3D, input and players instead of who can reach it and how many people use it; art style instead of light or dark. The rules change too: you pick one of three art directions, a playable prototype with placeholder art comes before polish, every approved prototype then gets a polish pass that gives each action visual and audio feedback, final art comes from an asset pack or generated images and is never drawn in code, tuning values live in one data file, assets follow one folder and naming scheme, `DESIGN.md` is laid out as a game design document, and game logic is kept apart from rendering so it can be tested. There is no UI kit page.

**Already have code?** The same prompt works. Claude reads the codebase instead of proposing a stack, merges into any existing `CLAUDE.md` and `.claude/` files instead of overwriting them, fills `DESIGN.md` and the UI kit from the existing UI, and leaves product code alone.

There's no server code, no login, and no tracking. Your answers are never saved: refreshing the page starts over, and the browser asks first if you have answered anything. **Start over** on the last step clears them without a refresh. The browser's Back button goes to the previous step. After the first visit, the page also works offline.

## Use it

1. Open the page and go through the six steps: Project, Where it runs, Look and feel, Working rules, Models, Your prompt. Every question is optional.
2. On the last step, click **Copy prompt** or **Download .md**.
3. In your project folder, start Claude Code and paste the prompt.

## Run it locally

It's plain HTML, CSS and JavaScript modules with no build step. Any static server works:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` straight from disk (`file://`) won't work, because browsers block JavaScript modules there.

## Develop

```bash
npm install
npm test          # Vitest; UI tests run in jsdom
```

| Where | What |
|---|---|
| `src/models.js` | The **only** list of models (names and the ids written into agent files). Edit it when models change. |
| `src/catalog.js` | Question options, built-in UI rules, kinds of work (the agents), presets |
| `src/state.js` | Pure state operations |
| `src/prompt.js` | `buildPrompt(state)`: a pure function that produces the prompt |
| `src/storage.js` | Clears answers saved by older versions, plus preset export and import |
| `src/ui/` | One module per step, plus the wizard shell |

## Deploy to `nwtrix-arr` and publish at `kickoff.nwtrix.com`

Kickoff runs on the server as its own compose stack in `~/kickoff-stack`, set up like the other stacks there (for example `wh40k-stack`):

- **caddy**: a hardened `caddy:2-alpine` that serves the static files. It runs read-only with all capabilities dropped.
- **cloudflared**: this stack's **own** Cloudflare Tunnel connector. It only makes outbound connections and forwards `kickoff.nwtrix.com` to `http://caddy:80` over the stack's private network.

Nothing is exposed on the server except `127.0.0.1:8282`, which is only for checking over SSH. You don't need to open any ports on your router.

### 1. Create the tunnel in Cloudflare (once)

`nwtrix.com` must already be a zone in your Cloudflare account.

1. Go to **Cloudflare dashboard → Zero Trust → Networks → Tunnels** and click **Create a tunnel**.
2. Choose **Cloudflared** as the connector type and name the tunnel `kickoff`.
3. On the install screen, pick **Docker** and copy only the **token**: the long `eyJ…` value after `--token`. Don't run the command it shows; the stack runs cloudflared itself.
4. Click **Next** and add the **Public Hostname**:
   - **Subdomain:** `kickoff`
   - **Domain:** `nwtrix.com`
   - **Path:** leave empty
   - **Service type:** `HTTP`
   - **URL:** `caddy:80`
5. Save. Cloudflare creates the `kickoff` DNS record for you.

### 2. Put the token on the server (once)

The token is a secret. It lives only in `~/kickoff-stack/.env` on the server and never goes into git.

```bash
deploy/deploy.sh                 # first run: copies the files, then stops and asks for .env
ssh nwtrix-arr
cd ~/kickoff-stack && cp .env.example .env && nano .env    # paste KICKOFF_TUNNEL_TOKEN=eyJ…
```

### 3. Deploy (first time and every update)

```bash
deploy/deploy.sh                 # defaults: host nwtrix-arr, folder ~/kickoff-stack
```

The script builds a copy of `index.html`, `styles.css`, `sw.js`, `src/` and `fonts/`, stamps it with the commit (`deploy/stamp.mjs` adds `?v=<commit>` to every file the page loads, so no browser runs a stale file even though Cloudflare caches them for hours), copies it to `~/kickoff-stack/site/`, copies `docker-compose.yml`, `Caddyfile` and `.env.example`, runs `docker compose up -d`, and checks `http://127.0.0.1:8282/` on the server. It never touches `.env`.

### 4. Check that it's live

```bash
curl -I https://kickoff.nwtrix.com   # expect 200 and "server: cloudflare"
```

Within a few seconds the tunnel shows **Healthy** in the dashboard. On the server, `docker compose logs cloudflared` in `~/kickoff-stack` should show `Registered tunnel connection` and an ingress rule for `kickoff.nwtrix.com`.

Recommended Cloudflare settings:
- **SSL/TLS → Edge Certificates → Always Use HTTPS:** on.
- **Caching:** Caddy sends `Cache-Control: no-cache`, so a new deploy shows up right away.
- **Optional, to keep it private to friends:** in **Zero Trust → Access → Applications**, add a self-hosted app for `kickoff.nwtrix.com` with an email allow-list policy.
