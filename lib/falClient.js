// ============================================================================
//  fal CLIENT  —  THE ONLY PLACE THE fal KEY IS USED
// ============================================================================
//
//  Runs server-side only (inside API routes). The browser and agents never
//  see FAL_KEY. We use fal's queue API so long renders (45-90s) never block
//  the request: submit -> get request_id -> poll status -> fetch result.
// ============================================================================

import { fal } from "@fal-ai/client";

if (process.env.FAL_KEY) {
  fal.config({ credentials: process.env.FAL_KEY });
}

// Submit a generation to the queue. Returns { requestId }.
export async function submitGeneration({ endpoint, imageUrl, prompt, negativePrompt, duration, webhookUrl }) {
  const input = {
    image_url: imageUrl, // accepts a public URL OR a base64 data URI
    prompt,
  };
  // Optional fields — only sent if the model/inputs provide them.
  if (negativePrompt) input.negative_prompt = negativePrompt;
  if (duration) input.duration = duration;

  const opts = { input };
  if (webhookUrl) opts.webhookUrl = webhookUrl;

  const { request_id } = await fal.queue.submit(endpoint, opts);
  return { requestId: request_id };
}

// Check status. Returns { status, logs }.
export async function getStatus({ endpoint, requestId }) {
  const res = await fal.queue.status(endpoint, { requestId, logs: false });
  return res; // { status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED", ... }
}

// Fetch the finished result. Returns the raw data payload from fal.
export async function getResult({ endpoint, requestId }) {
  const res = await fal.queue.result(endpoint, { requestId });
  return res.data;
}

// Pull the first video URL out of a fal result payload (shapes vary by model).
export function extractVideoUrl(data) {
  if (!data) return null;
  if (data.video && data.video.url) return data.video.url;
  if (Array.isArray(data.videos) && data.videos[0]?.url) return data.videos[0].url;
  if (data.url && String(data.url).match(/\.mp4($|\?)/)) return data.url;
  return null;
}

export function falConfigured() {
  return Boolean(process.env.FAL_KEY);
}
