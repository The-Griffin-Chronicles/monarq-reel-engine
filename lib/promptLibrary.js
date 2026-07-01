// ============================================================================
//  PROMPT LIBRARY  —  THE MONARQ REEL ENGINE PLAYBOOK
// ============================================================================
//
//  This is the "best prompt engineering" handed to every surface (web, CLI,
//  and your AI agents via MCP). An agent or a human supplies a rough intent —
//  "show the hoodie, premium, moody" — and this module expands it into a
//  structured, model-friendly generation prompt.
//
//  WHY IT'S BUILT THIS WAY
//  Image-to-video models follow a reliable recipe. The strongest results come
//  from prompts ordered as:
//      SUBJECT  ->  WHAT MOVES  ->  CAMERA  ->  LIGHTING  ->  MOOD  ->  QUALITY
//  ...with motion described in calm, concrete sentences (not keyword soup),
//  and an explicit instruction to KEEP THE PRODUCT INTACT (logos, text, and
//  shape must not warp). That last rule is the #1 thing that separates a
//  usable merch ad from an AI mess.
//
//  This library is versioned. Treat it as an operational standard: edit the
//  vocabulary banks, bump PLAYBOOK_VERSION, and every surface improves at once.
// ============================================================================

export const PLAYBOOK_VERSION = "1.0.0";

// ---- Vocabulary banks ------------------------------------------------------
// Plain-language tags map to the precise phrasing the models respond to best.

const CAMERA = {
  "slow zoom": "the camera performs a slow, steady push-in toward the product",
  "zoom": "the camera performs a slow, steady push-in toward the product",
  "orbit": "the camera smoothly orbits around the product in a slow arc",
  "tracking": "the camera tracks alongside the product in a smooth lateral move",
  "crane": "the camera rises in a slow crane move, revealing the product",
  "dolly": "the camera dollies forward with a cinematic, deliberate glide",
  "static": "the camera holds a locked, stable frame",
  "handheld": "subtle handheld motion adds organic, premium energy",
};

const LIGHTING = {
  "studio": "premium studio lighting with a large soft key and gentle fill",
  "moody": "low-key chiaroscuro lighting, deep shadows, a single sculpting rim light",
  "natural": "soft natural daylight, clean and airy",
  "neon": "moody ambient light with controlled colored neon accents",
  "luxury": "high-end product lighting, soft falloff, subtle specular highlights",
  "golden": "warm golden-hour glow wrapping the product",
};

const MOOD = {
  "premium": "premium, aspirational, high-end commercial feel",
  "luxury": "refined luxury aesthetic, restrained and elegant",
  "energetic": "bold, kinetic, confident street energy",
  "calm": "serene, minimal, contemplative",
  "cinematic": "cinematic, filmic color, shallow depth of field",
};

// House default — used when the user gives no motion/lighting direction.
const HOUSE_DEFAULT = {
  camera: CAMERA["slow zoom"],
  lighting: LIGHTING["luxury"],
  mood: MOOD["premium"],
};

// Quality + integrity tail appended to every prompt.
const QUALITY_TAIL =
  "Sharp focus, clean composition, 9:16 vertical framing, professional commercial grade, high detail.";

// Product integrity clause — the single most important line for merch.
const INTEGRITY_CLAUSE =
  "The product stays physically consistent and undistorted throughout; " +
  "any logos, text, and labels remain legible, correctly spelled, and unwarped.";

// Negative prompt — what we steer the model away from.
export const DEFAULT_NEGATIVE_PROMPT =
  "warped product, distorted logo, garbled text, melting edges, extra limbs, " +
  "flickering, low quality, blurry, watermark, jittery motion, morphing shapes";

// ---- Matching helpers ------------------------------------------------------

function matchBank(text, bank, fallback) {
  if (!text) return fallback;
  const lower = text.toLowerCase();
  const phrases = [];
  for (const [key, phrase] of Object.entries(bank)) {
    if (lower.includes(key)) phrases.push(phrase);
  }
  return phrases.length ? phrases.join("; ") : fallback || text;
}

// ---- The main builder ------------------------------------------------------
//
//  Input:
//    idea     (required) "what is this clip about" — e.g. product + angle
//    motion   (optional) free text e.g. "cinematic slow zoom, studio light"
//    product  (optional) short product name to anchor the subject
//  Output:
//    { prompt, negative_prompt, version, parts }
//
export function buildPrompt({ idea, motion = "", product = "" } = {}) {
  if (!idea || !idea.trim()) {
    throw new Error("buildPrompt: 'idea' is required.");
  }

  const subject = product
    ? `${product}. ${idea.trim()}`
    : idea.trim();

  const camera = matchBank(motion, CAMERA, HOUSE_DEFAULT.camera);
  const lighting = matchBank(motion, LIGHTING, HOUSE_DEFAULT.lighting);
  const mood = matchBank(motion, MOOD, HOUSE_DEFAULT.mood);

  // Compose in the proven order. Sentences, not keyword soup.
  const prompt = [
    subject.endsWith(".") ? subject : subject + ".",
    `${capitalize(camera)}.`,
    `${capitalize(lighting)}.`,
    `${capitalize(mood)}.`,
    INTEGRITY_CLAUSE,
    QUALITY_TAIL,
  ].join(" ");

  return {
    prompt,
    negative_prompt: DEFAULT_NEGATIVE_PROMPT,
    version: PLAYBOOK_VERSION,
    parts: { subject, camera, lighting, mood },
  };
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// Expose the banks so the UI / agents can show available "directives".
export const DIRECTIVES = {
  camera: Object.keys(CAMERA),
  lighting: Object.keys(LIGHTING),
  mood: Object.keys(MOOD),
};
