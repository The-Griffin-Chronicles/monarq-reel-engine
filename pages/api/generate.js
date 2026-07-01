// ============================================================================
//  POST /api/generate  —  THE CORE
//  All three doors (web, CLI, MCP) funnel through here.
//  Flow: auth -> validate -> build optimized prompt -> estimate + guard spend
//        -> submit to fal queue -> record spend -> return request_id + prompt.
// ============================================================================

import { isAuthed } from "../../lib/auth";
import { getModel, estimateCost, resolveDuration, DEFAULT_MODEL } from "../../lib/models";
import { buildPrompt } from "../../lib/promptLibrary";
import { assertWithinBudget, recordSpend } from "../../lib/spendGuard";
import { submitGeneration, falConfigured } from "../../lib/falClient";

export const config = {
  api: { bodyParser: { sizeLimit: "12mb" } }, // room for base64 product images
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!isAuthed(req)) {
    return res.status(401).json({ error: "Not authorized." });
  }
  if (!falConfigured()) {
    return res.status(500).json({ error: "FAL_KEY is not set on the server." });
  }

  try {
    const {
      imageUrl,          // public URL or base64 data URI of the product image
      idea,              // "Campaign Angle / Core Idea"
      motion = "",       // "Visual Motion Directives"
      product = "",      // optional product name
      model = DEFAULT_MODEL,
      duration,          // requested seconds
    } = req.body || {};

    if (!imageUrl) return res.status(400).json({ error: "A product image is required." });
    if (!idea || !idea.trim()) return res.status(400).json({ error: "Campaign angle / idea is required." });

    const m = getModel(model);
    if (!m) return res.status(400).json({ error: `Unknown model: ${model}` });

    const dur = resolveDuration(model, duration);
    const estCost = estimateCost(model, dur);

    // Guard the wallet BEFORE spending anything.
    await assertWithinBudget(estCost);

    // Build the optimized prompt from the playbook.
    const built = buildPrompt({ idea, motion, product });

    // Optional webhook (left off by default — single-user polling is simpler).
    const webhookUrl = process.env.PUBLIC_BASE_URL
      ? `${process.env.PUBLIC_BASE_URL}/api/webhook`
      : undefined;

    const { requestId } = await submitGeneration({
      endpoint: m.endpoint,
      imageUrl,
      prompt: built.prompt,
      negativePrompt: built.negative_prompt,
      duration: dur,
      webhookUrl,
    });

    await recordSpend(estCost);

    return res.status(202).json({
      requestId,
      model,
      endpoint: m.endpoint,
      duration: dur,
      estCost,
      prompt: built.prompt,
      playbookVersion: built.version,
    });
  } catch (err) {
    const status = err.code === "PER_RUN_LIMIT" || err.code === "DAILY_CAP" ? 402 : 500;
    return res.status(status).json({ error: err.message || "Generation failed." });
  }
}
