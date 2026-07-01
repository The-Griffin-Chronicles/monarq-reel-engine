# BUILD BRIEF — Monarq Omni Reel Engine
**House:** Monarq Omni Labs · **Status:** Phase 1 (personal) shipped, SaaS deferred

Drop this file into the Labs project so the full context travels with the build.

---

## Purpose
A private image-to-video ad generator. Phase 1 goal: run cheap 9:16 vertical ads
for Monarq merch/products, proving the use case before any public release. The
driver is cost — USD-priced subscription tools punish a ZAR earner, so we use
wholesale pay-per-generation model access instead.

## Scope decision (deliberate)
The original Gemini spec described a full multi-tenant SaaS (PayPal, credits,
RLS, webhooks, sequential video chaining). That was cut for Phase 1 because its
only customer is currently the founder. We built the **engine**, not the
storefront. The SaaS layer wraps around this later, unchanged.

## Stack
- **Frontend/host:** Next.js (Pages Router) on Vercel free tier.
- **Video engine:** fal.ai (prepaid wallet — native, no custom billing needed).
- **Models:** Wan 2.2 5B (budget), Wan 2.1 Pro (workhorse), Wan 2.6 Flash
  (native 5/10/15s — replaces the old frame-chaining hack), Veo 3.1 (cinematic).
- **Persistence:** none required in v1 (gallery in browser; fal hosts MP4s).
  Optional Upstash Redis only for the daily spend cap.

## Architecture — one core, three doors
- **Headless core:** `/pages/api/generate` + `/status` (+ `/spend`, `/config`).
- **Door 1 Web:** password-locked dashboard, Monarq house styling.
- **Door 2 CLI:** `cli/reel.mjs`.
- **Door 3 MCP:** `mcp/server.mjs` — `generate_reel` + `check_reel` tools.
- The **fal key lives only server-side**. Web uses `APP_PASSWORD`; CLI/MCP use
  `API_TOKEN`. Agents never see the fal key.

## Key components
- `lib/models.js` — model registry; the ONE file to edit to add/reprice engines.
- `lib/promptLibrary.js` — versioned prompt-engineering playbook. Turns a rough
  idea into a model-optimized prompt; enforces product/logo integrity (the make-
  or-break rule for merch). This is also the asset to teach others later.
- `lib/spendGuard.js` — per-run ceiling (always on) + optional daily cap. The
  seatbelt for autonomous agents on a prepaid wallet.

## Cost reality (verify on fal.ai/pricing)
~$0.20 (Wan 2.2 5B, 5s) · ~$0.80 (Wan Pro, 6s) · ~$0.08/s (Wan 2.6 Flash) ·
~$0.20/s (Veo 3.1). Apply for fal's startup credits as Monarq Omni.

## Open follow-ups / Phase 2 hooks
1. Confirm exact fal model slugs + prices in `lib/models.js` against live pages.
2. Optional: swap browser gallery for server storage so agent-made clips appear
   across devices.
3. Optional: webhook route instead of polling (set `PUBLIC_BASE_URL`).
4. SaaS layer when proven: Supabase auth + credits + PayPal capture + RLS,
   wrapping the existing core. Reuse the spend guard as the credit-debit engine.

## House brand applied
Obsidian canvas, Monarch Gold accent (used sparingly), Ivory text, Cormorant
Garamond display + Inter body. Tagline energy: "We don't follow culture. We
create it."
