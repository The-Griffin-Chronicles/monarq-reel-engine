# Wiring the Reel Engine into Claude (MCP)

This lets Claude (and other agents) generate videos by calling your deployed app.
The fal key stays on the server — the agent only ever holds `API_TOKEN`.

## Prerequisites
- Your app is deployed (you have a Vercel URL and your `API_TOKEN`).
- Node.js 18+ installed locally, and this project's folder on your machine
  with dependencies installed once: `npm install`.

## Claude Desktop

Open Claude Desktop → Settings → Developer → Edit Config, and add:

```json
{
  "mcpServers": {
    "monarq-reel-engine": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/monarq-reel-engine/mcp/server.mjs"],
      "env": {
        "REEL_BASE_URL": "https://your-app.vercel.app",
        "REEL_API_TOKEN": "<your API_TOKEN>"
      }
    }
  }
}
```

Replace the path, URL, and token. Restart Claude Desktop. You'll see two tools:

- **generate_reel** — give it an image URL + a plain idea; it returns a
  `request_id` and `endpoint`.
- **check_reel** — poll with that `request_id` + `endpoint` until the MP4 is ready.

## Claude Code

```bash
claude mcp add monarq-reel-engine \
  --env REEL_BASE_URL=https://your-app.vercel.app \
  --env REEL_API_TOKEN=<your API_TOKEN> \
  -- node /ABSOLUTE/PATH/TO/monarq-reel-engine/mcp/server.mjs
```

## Example agent instruction

> "Use generate_reel to make a 6-second Wan Pro ad from this product image
> [URL], idea: premium hero shot for the copper hoodie drop. Then poll
> check_reel until it's done and give me the MP4 link."

The spend guard still applies to every agent call — an agent cannot exceed your
per-run ceiling or daily cap.
