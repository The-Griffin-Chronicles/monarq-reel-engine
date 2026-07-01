#!/usr/bin/env node
// ============================================================================
//  Monarq Reel Engine — MCP Server
//  Exposes the Reel Engine to Claude and other agents as native tools.
//  It calls your DEPLOYED app over HTTPS; the fal key never reaches the agent.
//
//  Env required:
//    REEL_BASE_URL   = https://your-app.vercel.app
//    REEL_API_TOKEN  = <your API_TOKEN>
//
//  Tools:
//    generate_reel(image_url, idea, motion?, product?, model?, duration?)
//    check_reel(request_id, endpoint)
//
//  See mcp/README.md for wiring this into Claude Desktop / Claude Code.
// ============================================================================

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE = process.env.REEL_BASE_URL;
const TOKEN = process.env.REEL_API_TOKEN;

function headers(extra = {}) {
  return { Authorization: `Bearer ${TOKEN}`, ...extra };
}

const server = new McpServer({ name: "monarq-reel-engine", version: "1.0.0" });

server.tool(
  "generate_reel",
  "Generate a 9:16 vertical marketing video from a product image. Returns a request_id and endpoint to poll with check_reel. The prompt is automatically optimized by the Monarq playbook — pass a plain idea and optional motion words.",
  {
    image_url: z.string().describe("Public URL OR base64 data URI of the product image."),
    idea: z.string().describe("What the clip is about, e.g. 'hero shot of the hoodie, drop teaser'."),
    motion: z.string().optional().describe("Optional motion words, e.g. 'slow zoom, luxury studio light, premium'."),
    product: z.string().optional().describe("Optional product name to anchor the subject."),
    model: z.string().optional().describe("Model key: wan-22-5b | wan-pro | wan-26-flash | veo-31."),
    duration: z.number().optional().describe("Seconds. Snaps to the nearest the model supports."),
  },
  async (args) => {
    const res = await fetch(`${BASE}/api/generate`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        imageUrl: args.image_url,
        idea: args.idea,
        motion: args.motion || "",
        product: args.product || "",
        model: args.model,
        duration: args.duration,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      return { content: [{ type: "text", text: `Error: ${j.error}` }], isError: true };
    }
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          request_id: j.requestId, endpoint: j.endpoint,
          model: j.model, duration: j.duration, est_cost_usd: j.estCost,
          optimized_prompt: j.prompt,
          next: "Poll check_reel with request_id + endpoint until status is COMPLETED.",
        }, null, 2),
      }],
    };
  }
);

server.tool(
  "check_reel",
  "Check whether a reel is finished. When COMPLETED, returns the hosted MP4 URL.",
  {
    request_id: z.string(),
    endpoint: z.string().describe("The endpoint returned by generate_reel."),
  },
  async (args) => {
    const res = await fetch(
      `${BASE}/api/status?id=${encodeURIComponent(args.request_id)}&endpoint=${encodeURIComponent(args.endpoint)}`,
      { headers: headers() }
    );
    const j = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(j, null, 2) }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
