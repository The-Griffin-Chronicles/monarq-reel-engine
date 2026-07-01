// ============================================================================
//  GET /api/status?id=<requestId>&endpoint=<endpoint>
//  Polled by the web UI / CLI / MCP until status === "COMPLETED".
// ============================================================================

import { isAuthed } from "../../lib/auth";
import { getStatus, getResult, extractVideoUrl } from "../../lib/falClient";

export default async function handler(req, res) {
  if (!isAuthed(req)) {
    return res.status(401).json({ error: "Not authorized." });
  }

  const { id, endpoint } = req.query;
  if (!id || !endpoint) {
    return res.status(400).json({ error: "Missing id or endpoint." });
  }

  try {
    const status = await getStatus({ endpoint, requestId: id });
    const state = status.status; // IN_QUEUE | IN_PROGRESS | COMPLETED

    if (state !== "COMPLETED") {
      return res.status(200).json({ status: state });
    }

    const data = await getResult({ endpoint, requestId: id });
    const videoUrl = extractVideoUrl(data);
    return res.status(200).json({ status: "COMPLETED", videoUrl, raw: data });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Status check failed." });
  }
}
