// ============================================================================
//  GET /api/spend  —  today's usage vs your caps (NOT your fal wallet balance)
//  Your true fal balance lives in the fal dashboard. This shows what THIS app
//  has spent today and how close you are to your daily cap.
// ============================================================================

import { isAuthed } from "../../lib/auth";
import { spentToday, guardConfig } from "../../lib/spendGuard";

export default async function handler(req, res) {
  if (!isAuthed(req)) {
    return res.status(401).json({ error: "Not authorized." });
  }
  const cfg = guardConfig();
  const used = await spentToday();
  return res.status(200).json({
    spentToday: Number(used.toFixed(3)),
    ...cfg,
  });
}
