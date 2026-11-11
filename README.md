# Kickoff

A single static page that turns a few plain-language answers into **one prompt** you paste into Claude Code at the start of a new project. Claude then proposes a tech stack, waits for your approval, and creates:

- `CLAUDE.md`: the superpowers test-first workflow, your UI rules, and which agent does which kind of work
- `.claude/settings.json`: the model for the main conversation
- `.claude/agents/*.md`: one agent per kind of work, each with its own model and fallback
- `docs/ui/ui-rules.md`: the shared UI rules file. The first approved mockup fills it in, and later features add to it.

There's no server code, no login, and no tracking. Your answers are saved only in your own browser.

## Use it

1. Open the page and go through the five steps: Project, Where it runs, UI/UX rules, Models, Your prompt. Every question is optional.
2. On the last step, click **Copy prompt** or **Download .md**.
3. In a new, empty project folder that has the superpowers plugin, start Claude Code and paste the prompt.

On the Models step, **Export choices** saves your model setup to a small file and **Import choices** loads one, so you can share setups with friends.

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
| `src/storage.js` | Browser persistence, plus preset export and import |
| `src/ui/` | One module per step, plus the wizard shell |

## Deploy to `nwtrix-arr` and publish at `kickoff.nwtrix.com`

The site runs on the server in a small nginx container that listens **only on localhost** (`127.0.0.1:8088`). A Cloudflare Tunnel (`cloudflared`) publishes it at `https://kickoff.nwtrix.com`. No port needs to be opened on your router.

### 1. Ship the files

Requirements: SSH access to `nwtrix-arr`, and Docker with the compose plugin on the server.

```bash
deploy/deploy.sh nwtrix-arr ~/kickoff
```

This copies `index.html`, `styles.css` and `src/` to `~/kickoff/site/`, copies `deploy/docker-compose.yml` and `deploy/nginx.conf` to `~/kickoff/`, and runs `docker compose up -d`. To check it on the server:

```bash
curl -I http://127.0.0.1:8088   # expect HTTP/1.1 200 OK
```

Run the same command again whenever you want to publish changes.

If you'd rather not use Docker, point any static web server at `~/kickoff/site` on `127.0.0.1:8088`, and the Cloudflare steps below stay the same.

### 2. Publish through a Cloudflare Tunnel

`nwtrix.com` must already be a zone in your Cloudflare account. Choose **one** of the options below.

#### Option A: Cloudflare dashboard (remotely managed tunnel)

1. Go to **Cloudflare dashboard → Zero Trust → Networks → Tunnels**.
2. **If `nwtrix-arr` already runs a tunnel**, open that tunnel and go straight to step 4.
   **Otherwise**, click **Create a tunnel → Cloudflared**, name it (for example `nwtrix-arr`), and run the install command it shows on the server. It looks like `sudo cloudflared service install <TOKEN>`. Wait until the tunnel status shows **Healthy**.
3. If cloudflared runs in Docker rather than as a system service, use the Docker command the dashboard offers. Then use `http://host.docker.internal:8088`, or put both containers on the same Docker network and use `http://kickoff:80`, as the service URL in step 4.
4. Open the **Public Hostname** tab and click **Add a public hostname**:
   - **Subdomain:** `kickoff`
   - **Domain:** `nwtrix.com`
   - **Path:** leave empty
   - **Service type:** `HTTP`
   - **URL:** `127.0.0.1:8088`
5. Save. Cloudflare creates the `kickoff` CNAME DNS record for you.

#### Option B: config file (locally managed tunnel)

On the server:

```bash
cloudflared tunnel login                         # once; pick nwtrix.com
cloudflared tunnel create nwtrix-arr             # skip if the tunnel already exists
cloudflared tunnel route dns nwtrix-arr kickoff.nwtrix.com
```

Add an ingress rule to `~/.cloudflared/config.yml`, or to `/etc/cloudflared/config.yml` when it runs as a service. Rules are matched top to bottom, and the catch-all must stay last:

```yaml
tunnel: nwtrix-arr
credentials-file: /home/<you>/.cloudflared/<TUNNEL-UUID>.json

ingress:
  - hostname: kickoff.nwtrix.com
    service: http://127.0.0.1:8088
  # ...your other hostnames...
  - service: http_status:404
```

Check the config and restart the tunnel:

```bash
cloudflared tunnel ingress validate
sudo systemctl restart cloudflared     # or: cloudflared tunnel run nwtrix-arr
```

### 3. Check that it's live

```bash
curl -I https://kickoff.nwtrix.com    # expect 200 and "server: cloudflare"
```

Then open the page in a browser. Recommended Cloudflare settings for the `nwtrix.com` zone:
- **SSL/TLS → Edge Certificates → Always Use HTTPS:** on
- **Caching:** the defaults are fine. After you deploy, if changes don't show up, use **Caching → Configuration → Purge Everything** or purge `kickoff.nwtrix.com/*`.
- **Optional, to keep it private to friends:** in **Zero Trust → Access → Applications**, add a self-hosted app for `kickoff.nwtrix.com` with an email allow-list policy.
