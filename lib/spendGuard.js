// ============================================================================
//  SPEND GUARD  —  PROTECTS YOUR fal WALLET FROM RUNAWAY SPEND
// ============================================================================
//
//  Two layers:
//    1. PER-RUN CEILING  (always on, no setup): rejects any single generation
//       that would cost more than MAX_COST_PER_RUN. Stateless, can't fail.
//    2. DAILY CAP        (optional): tracks total spend per day and blocks
//       once DAILY_SPEND_CAP is reached. Needs a tiny durable store so the
//       count survives across serverless instances — we use Upstash Redis
//       over its REST API (free tier, two env vars, ~3 clicks to set up).
//
//  If Upstash is NOT configured, the daily cap simply switches off and logs a
//  warning — the per-run ceiling still protects you. Nothing breaks.
//
//  This matters most the moment you give agents the keys: an agent in a loop
//  can drain a prepaid wallet fast. These caps are the seatbelt.
// ============================================================================

const MAX_COST_PER_RUN = Number(process.env.MAX_COST_PER_RUN || "1.50");
const DAILY_SPEND_CAP = Number(process.env.DAILY_SPEND_CAP || "0"); // 0 = off

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || "";
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || "";
const upstashEnabled = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

function todayKey() {
  const d = new Date();
  const ymd = d.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  return `reel:spend:${ymd}`;
}

// Minimal Upstash REST call: ["INCRBYFLOAT", key, amount] etc.
async function upstash(command) {
  const res = await fetch(UPSTASH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`Upstash error ${res.status}`);
  const json = await res.json();
  return json.result;
}

// How much has been spent today (0 if tracking is off).
export async function spentToday() {
  if (!upstashEnabled) return 0;
  try {
    const val = await upstash(["GET", todayKey()]);
    return val ? Number(val) : 0;
  } catch (e) {
    console.warn("[spendGuard] could not read daily spend:", e.message);
    return 0;
  }
}

// Called BEFORE submitting a generation. Throws a clear error if blocked.
export async function assertWithinBudget(estCost) {
  if (!Number.isFinite(estCost)) {
    throw new Error("Could not estimate cost for this model.");
  }

  // Layer 1 — per-run ceiling
  if (estCost > MAX_COST_PER_RUN) {
    const err = new Error(
      `This run would cost ~$${estCost.toFixed(2)}, above your per-run limit of $${MAX_COST_PER_RUN.toFixed(2)}. ` +
        `Pick a shorter duration or a cheaper model.`
    );
    err.code = "PER_RUN_LIMIT";
    throw err;
  }

  // Layer 2 — daily cap (only if configured)
  if (DAILY_SPEND_CAP > 0) {
    if (!upstashEnabled) {
      console.warn(
        "[spendGuard] DAILY_SPEND_CAP set but Upstash not configured — daily cap is OFF."
      );
      return;
    }
    const used = await spentToday();
    if (used + estCost > DAILY_SPEND_CAP) {
      const err = new Error(
        `Daily spend cap reached. Used ~$${used.toFixed(2)} of $${DAILY_SPEND_CAP.toFixed(
          2
        )} today. Try again tomorrow or raise DAILY_SPEND_CAP.`
      );
      err.code = "DAILY_CAP";
      throw err;
    }
  }
}

// Called AFTER a successful submit, to record the spend.
export async function recordSpend(estCost) {
  if (!upstashEnabled || DAILY_SPEND_CAP <= 0) return;
  try {
    await upstash(["INCRBYFLOAT", todayKey(), String(estCost)]);
    // expire the key after 48h so it self-cleans
    await upstash(["EXPIRE", todayKey(), "172800"]);
  } catch (e) {
    console.warn("[spendGuard] could not record spend:", e.message);
  }
}

export function guardConfig() {
  return {
    maxCostPerRun: MAX_COST_PER_RUN,
    dailyCap: DAILY_SPEND_CAP,
    dailyTrackingEnabled: upstashEnabled && DAILY_SPEND_CAP > 0,
  };
}
