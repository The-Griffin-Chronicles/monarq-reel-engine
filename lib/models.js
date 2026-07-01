// ============================================================================
//  MODEL REGISTRY  —  THE ONE FILE YOU EDIT TO ADD / REPRICE / SWAP MODELS
// ============================================================================
//
//  Every fal video model lives here. The rest of the app reads from this list
//  and never hard-codes a model anywhere else. To add a model:
//    1. Open its page on https://fal.ai/models  (filter: image-to-video)
//    2. Copy the endpoint id shown in the API tab (e.g. "fal-ai/wan-i2v")
//    3. Copy its price from https://fal.ai/pricing
//    4. Add an entry below.
//
//  COST is used by the spend guard as a SAFETY CEILING. When in doubt, round
//  UP — it is better to slightly over-estimate and stay protected.
//
//  Two pricing shapes are supported:
//    - { costPerVideo: 0.80 }            flat price per clip (e.g. Wan Pro)
//    - { costPerSecond: 0.05 }           price scales with duration
// ============================================================================

export const MODELS = {
  // ---- Budget / high-volume background clips -----------------------------
  "wan-22-5b": {
    label: "Wan 2.2 (Fast / Budget)",
    endpoint: "fal-ai/wan/v2.2-5b/image-to-video",
    durations: [5],
    costPerVideo: 0.20, // verify on fal.ai/pricing
    blurb: "Cheapest. Great for testing angles and high volume.",
  },

  // ---- Workhorse: realistic product motion -------------------------------
  "wan-pro": {
    label: "Wan 2.1 Pro (Ultra-Realistic)",
    endpoint: "fal-ai/wan-pro/image-to-video",
    durations: [6], // Wan Pro outputs a fixed 6s, 1080p, 30fps clip
    costPerVideo: 0.80, // confirmed fal price
    blurb: "1080p, 30fps, 6s. The reliable pick for premium merch shots.",
  },

  // ---- Newer, longer native durations (kills the old 4D chaining hack) ----
  "wan-26-flash": {
    label: "Wan 2.6 Flash (Long / 5-15s)",
    endpoint: "wan/v2.6/image-to-video/flash",
    durations: [5, 10, 15],
    costPerSecond: 0.08, // verify on fal.ai/pricing
    blurb: "Native 5/10/15s in one pass. No stitching, no seams.",
  },

  // ---- Cinematic flagship (more expensive) -------------------------------
  "veo-31": {
    label: "Veo 3.1 (Cinematic)",
    endpoint: "fal-ai/veo3.1/image-to-video",
    durations: [5, 8],
    costPerSecond: 0.20, // verify on fal.ai/pricing
    blurb: "Top-tier motion + audio. Use for hero campaign pieces only.",
  },

  // Add Kling, LTX, Seedance, etc. here the same way when you want them.
};

export const DEFAULT_MODEL = "wan-pro";

// ---- helpers ---------------------------------------------------------------

export function getModel(key) {
  return MODELS[key] || null;
}

export function listModels() {
  return Object.entries(MODELS).map(([key, m]) => ({ key, ...m }));
}

// Estimate USD cost for a given model + duration. Always rounds toward safety.
export function estimateCost(key, duration) {
  const m = MODELS[key];
  if (!m) return null;
  if (typeof m.costPerVideo === "number") return m.costPerVideo;
  if (typeof m.costPerSecond === "number") {
    const d = duration || Math.max(...m.durations);
    return Number((m.costPerSecond * d).toFixed(3));
  }
  return null;
}

// Pick a valid duration for a model (nearest supported to what was requested).
export function resolveDuration(key, requested) {
  const m = MODELS[key];
  if (!m) return null;
  if (!requested) return m.durations[0];
  if (m.durations.includes(requested)) return requested;
  // snap to the closest supported duration
  return m.durations.reduce((best, d) =>
    Math.abs(d - requested) < Math.abs(best - requested) ? d : best
  );
}
