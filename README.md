# Kickoff

A single static page that turns a few plain-language answers into **one prompt** you paste into Claude Code at the start of a new project. Claude then proposes a tech stack, waits for your approval, and creates:

- `CLAUDE.md`: the test-first workflow, your UI rules, which agent does which kind of work, and how to use the Caveman and Ponytail plugins: each is either required (Claude installs it if it's missing and always uses it) or optional (used only if already installed)
- `.claude/settings.json`: the model for the main conversation, and rules that stop Claude reading generated and bulky files (dependency folders, build output, lock files) by accident
- `.claude/agents/*.md`: one agent per kind of work, each with its own model
- `DESIGN.md`: the design rules, in the DESIGN.md format that tools like Impeccable read. The first approved mockup fills it in, and later features add to it.
- `GLOSSARY.md`: the project's own terms, each with a short description. Claude keeps it up to date but asks you to confirm every term and its description before adding it.
- a **UI kit** page: the first approved mockup also produces one page or screen that shows every token and base component, and features build from it.

Some answers become rules on their own: strict accessibility, light *and* dark mode, more than one interface language, and personal data or payments each add a rule and a reviewer check. Terminal apps (CLI, Terminal UI) skip the questions that don't fit them (who can reach it, light or dark) and get terminal versions of the rules instead; a Terminal UI also gets a screen-size rule, and a CLI-only app has no UI kit page.

**Making a game?** Pick *Game* on the *Start* step. The questions change to fit: the core loop instead of day-one jobs; 2D or 3D, input and players instead of accounts and data; art style instead of light or dark. The rules change too: a playable prototype with placeholder art comes before polish, tuning values live in one data file, assets follow one folder and naming scheme, `DESIGN.md` is laid out as a game design document, and game logic is kept apart from rendering so it can be tested. There is no UI kit page.

**Already have code?** Pick *Already has code* on the *Start* step. Claude then reads the codebase instead of proposing a stack, merges into any existing `CLAUDE.md` and `.claude/` files, fills `DESIGN.md` and the UI kit from the existing UI, and leaves product code alone. You also pick which steps to include — *Project* (which brings the test-first workflow and the glossary), *Where it runs*, *Look and rules*, *Models*, or any mix — and only those go into the prompt; the steps for the rest stay listed but greyed out. Questions you leave blank are left out too, so nothing about the project changes that you didn't ask for.

There's no server code, no login, and no tracking. Your answers are never saved: refreshing the page starts over, and the browser asks first if you have answered anything. **Start over** on the first step clears them without a refresh. The browser's Back button goes to the previous step. After the first visit, the page also works offline.

## Use it

1. Open the page and go through the seven steps: Start, Project, Where it runs, Look and rules, Models, Recommendations, Your prompt. Every question is optional.
2. On the last step, click **Copy prompt** or **Download .md**.
3. In a new, empty project folder, start Claude Code and paste the prompt. Plugins switched to *Required* on the Recommendations step are installed by Claude during setup; install any others yourself first if you want them. A required plugin's skills are also preloaded into the agents it is for, because agents do not inherit skills from the main conversation.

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
| `src/catalog.js` | Question options, built-in UI rules, kinds of work, presets |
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
