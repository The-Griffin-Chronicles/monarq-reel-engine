# Monarq Omni — Reel Engine

Turn a product photo into a 9:16 vertical ad. Built for you first (run your own
merch ads cheaply), and ready to grow into a public tool later. Three ways to use
it: the **web dashboard**, a **command line**, and an **MCP server** so your AI
agents can make videos for you.

You do **not** need to code. This guide is copy, paste, click.

---

## What it costs to run

This app doesn't charge you. You pay **fal.ai** directly, per video, from a
prepaid balance you top up (like loading airtime). Rough costs per clip today:

| Engine | Length | ~Cost each |
|---|---|---|
| Wan 2.2 (Fast) | 5s | ~$0.20 |
| Wan 2.1 Pro | 6s | ~$0.80 |
| Wan 2.6 Flash | up to 15s | ~$0.08/sec |
| Veo 3.1 (Cinematic) | 5–8s | ~$0.20/sec |

Prices drift — the live ones are on https://fal.ai/pricing. The app's built-in
spend guard stops any single run that would cost more than your limit.

---

## Part 1 — Get your fal key (5 min)

1. Go to **https://fal.ai** and sign up.
2. Add funds (a $10–$20 top-up is plenty to start). Card payment works from SA.
3. Open **Dashboard → Keys**, create a key, and copy it. Keep it private.
   > Tip: fal runs a startup credit program ($500+). Worth applying as Monarq Omni.

---

## Part 2 — Put the code on GitHub (10 min, no terminal)

1. Make a free account at **https://github.com**.
2. Click **New repository** → name it `monarq-reel-engine` → **Private** → Create.
3. On the new repo page, click **uploading an existing file**.
4. Unzip the folder I gave you, then **drag all the files inside it** into the
   upload box (not the outer folder — its contents). Click **Commit changes**.

---

## Part 3 — Deploy on Vercel (10 min)

1. Go to **https://vercel.com** and sign up **with your GitHub account**.
2. Click **Add New → Project**, find `monarq-reel-engine`, click **Import**.
3. Before clicking Deploy, open **Environment Variables** and add these:

   | Name | Value |
   |---|---|
   | `FAL_KEY` | the fal key from Part 1 |
   | `APP_PASSWORD` | a password only you know |
   | `API_TOKEN` | a long random token (see Part 4) |
   | `MAX_COST_PER_RUN` | `1.50` |

4. Click **Deploy**. After ~2 minutes you get a link like
   `https://monarq-reel-engine.vercel.app`. Open it, type your password, done.

---

## Part 4 — Generate your API token

Your CLI and AI agents log in with `API_TOKEN`. Make a strong random one:

- Easiest: visit **https://www.uuidgenerator.net**, copy a UUID, then paste it
  twice end-to-end so it's nice and long. Use that as `API_TOKEN`.
- Or on a Mac/Linux terminal: `openssl rand -hex 32`

Paste it into the Vercel `API_TOKEN` variable (Part 3, step 3).

---

## Part 5 — Use it

**Web:** open your Vercel link → upload a product photo → write a campaign angle
(e.g. *"hero shot of the hoodie on a rotating pedestal, drop teaser"*) → add
optional motion words (*"cinematic slow zoom, luxury studio light"*) → pick an
engine → **Generate**. Watch it render, then download the MP4 from the Lookbook.

**Command line (optional):**
```bash
export REEL_BASE_URL="https://your-app.vercel.app"
export REEL_API_TOKEN="<your API_TOKEN>"

node cli/reel.mjs generate \
  --image ./hoodie.png \
  --idea "Hero shot of the hoodie, drop teaser" \
  --motion "cinematic slow zoom, luxury studio light, premium" \
  --model wan-pro
```

**AI agents (MCP):** see `mcp/README.md` to plug it into Claude.

---

## Optional — Daily spend cap (recommended once agents are live)

The per-run ceiling always works. To also cap **total spend per day** (important
when agents generate on their own):

1. In Vercel, open the **Storage** tab → add **Upstash Redis** (free). It auto-
   fills `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
2. Add a variable `DAILY_SPEND_CAP` = e.g. `10` (dollars/day).
3. Redeploy. The sidebar now shows today's spend against the cap.

---

## How it's built (so future-you, or a dev, can extend it)

- **One headless core** (`/pages/api`) that the web, CLI, and MCP all call.
- **`lib/models.js`** — the only file to edit to add/reprice/swap engines.
- **`lib/promptLibrary.js`** — your prompt-engineering playbook (versioned).
- **`lib/spendGuard.js`** — per-run ceiling + optional daily cap.
- **`lib/auth.js`** — web password + agent token; the fal key never leaves the server.

When you're ready to go public, the SaaS layer (user accounts, credits, PayPal)
wraps **around** this core — the engine itself doesn't change.
