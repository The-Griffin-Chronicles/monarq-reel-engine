#!/usr/bin/env node
// ============================================================================
//  Monarq Reel Engine — CLI
//  Talks to your DEPLOYED app over HTTPS. The fal key stays on the server.
//
//  Setup (once):
//    export REEL_BASE_URL="https://your-app.vercel.app"
//    export REEL_API_TOKEN="<your API_TOKEN>"
//
//  Usage:
//    node cli/reel.js generate --image ./hoodie.png \
//         --idea "Hero shot of the hoodie, drop teaser" \
//         --motion "cinematic slow zoom, luxury studio light" \
//         --model wan-pro --duration 6
//
//    node cli/reel.js status --id <requestId> --endpoint <endpoint>
//
//  generate polls automatically until the MP4 is ready and prints its URL.
// ============================================================================

import fs from "fs";
import path from "path";

const BASE = process.env.REEL_BASE_URL;
const TOKEN = process.env.REEL_API_TOKEN;

function die(msg) { console.error("✗ " + msg); process.exit(1); }
if (!BASE) die("Set REEL_BASE_URL to your deployed app URL.");
if (!TOKEN) die("Set REEL_API_TOKEN to your API_TOKEN.");

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
      out[key] = val;
    }
  }
  return out;
}

function authHeaders(extra = {}) {
  return { Authorization: `Bearer ${TOKEN}`, ...extra };
}

async function toImageInput(image) {
  if (!image) die("--image is required (local path or URL).");
  if (/^https?:\/\//.test(image)) return image;
  const abs = path.resolve(image);
  if (!fs.existsSync(abs)) die(`File not found: ${abs}`);
  const buf = fs.readFileSync(abs);
  const ext = path.extname(abs).slice(1).toLowerCase();
  const mime = ext === "png" ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cmdGenerate(a) {
  const imageUrl = await toImageInput(a.image);
  console.log("→ submitting…");
  const res = await fetch(`${BASE}/api/generate`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      imageUrl,
      idea: a.idea,
      motion: a.motion || "",
      product: a.product || "",
      model: a.model || undefined,
      duration: a.duration ? Number(a.duration) : undefined,
    }),
  });
  const j = await res.json();
  if (!res.ok) die(j.error || "submit failed");
  console.log(`  request: ${j.requestId}`);
  console.log(`  model:   ${j.model} (${j.duration}s, ~$${j.estCost})`);
  console.log(`  prompt:  ${j.prompt}`);

  process.stdout.write("→ rendering");
  while (true) {
    await sleep(5000);
    process.stdout.write(".");
    const sres = await fetch(
      `${BASE}/api/status?id=${encodeURIComponent(j.requestId)}&endpoint=${encodeURIComponent(j.endpoint)}`,
      { headers: authHeaders() }
    );
    const s = await sres.json();
    if (s.status === "COMPLETED" && s.videoUrl) {
      console.log("\n✓ done:\n" + s.videoUrl);
      return;
    }
    if (s.error) { console.log(""); die(s.error); }
  }
}

async function cmdStatus(a) {
  const res = await fetch(
    `${BASE}/api/status?id=${encodeURIComponent(a.id)}&endpoint=${encodeURIComponent(a.endpoint)}`,
    { headers: authHeaders() }
  );
  const j = await res.json();
  console.log(JSON.stringify(j, null, 2));
}

const [, , cmd, ...rest] = process.argv;
const args = parseArgs(rest);
(async () => {
  if (cmd === "generate") return cmdGenerate(args);
  if (cmd === "status") return cmdStatus(args);
  console.log("Commands: generate | status");
})();
