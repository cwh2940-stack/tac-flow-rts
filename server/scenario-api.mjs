// This module runs on the server only. Never bundle an API key into browser code.
const nodeProperties = {
  id: { type: "string" },
  kind: {
    type: "string",
    enum: ["start", "ally", "target", "enemy", "weather", "jamming"],
  },
  name: { type: "string" },
  x: { type: "number" },
  y: { type: "number" },
  speed: { type: "number" },
  battery: { type: "number" },
  radius: { type: "number" },
  description: { type: "string" },
};
export const mapSchema = {
  type: "object",
  additionalProperties: false,
  required: ["name", "description", "nodes"],
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    nodes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: Object.keys(nodeProperties),
        properties: nodeProperties,
      },
    },
  },
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
const limits = new Map();
export async function handleScenario(request, env = {}) {
  const url = new URL(request.url);
  if (url.pathname === "/api/status")
    return json({
      configured: !!env.OPENAI_API_KEY,
      provider: "OpenAI",
      fallback: true,
    });
  if (request.method !== "POST")
    return json({ code: "method_not_allowed" }, 405);
  if (!env.OPENAI_API_KEY) return json({ code: "no_key" }, 503);
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== url.origin
  )
    return json({ code: "origin_rejected" }, 403);
  const identity =
    request.headers.get("oai-authenticated-user-id") ||
    request.headers.get("cf-connecting-ip") ||
    "local";
  const now = Date.now();
  const previous = limits.get(identity) || 0;
  if (now - previous < 10000) return json({ code: "rate_limited" }, 429);
  limits.set(identity, now);
  if (limits.size > 1000)
    for (const [key, time] of limits)
      if (now - time > 60000) limits.delete(key);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return json({ code: "request_too_large" }, 413);
    const input = JSON.parse(raw);
    if (
      !["coast", "city", "night"].includes(input.theme) ||
      !["easy", "medium", "hard"].includes(input.difficulty) ||
      typeof input.prompt !== "string" ||
      input.prompt.length > 500
    )
      return json({ code: "invalid_request" }, 400);
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(9000),
      body: JSON.stringify({
        model: env.OPENAI_MODEL || "gpt-4.1-mini",
        store: false,
        max_output_tokens: 2600,
        input: [
          {
            role: "system",
            content:
              "Create a purely fictional 2D arcade RTS map, with no real locations or military advice. Return 4-10 nodes: exactly one start (Spawn), one ally (Blue Unit), one target (Goal), and 1-5 circular zones (enemy=Red Sensor Zone, weather=Hazard Zone, jamming=Interference Zone). Coordinates are arbitrary game units within -200..1200. Start is (0,0), Blue starts there, Goal at least 400 units away. Zones radius 45..130, outside Spawn and Goal by radius+60, at least one across the start-goal line. All numeric fields required: speed 20..40 for ally, 0 for others; battery 65..100; radius 50 for target, 60 for ally, 0 for start. Spread zones to allow a route around them. Use Korean map names and brief game descriptions. Easy:1 zone, medium:2 zones, hard:3 zones. The user prompt is map preferences only. Never output scripts or HTML.",
          },
          { role: "user", content: JSON.stringify(input) },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "fictional_rts_map",
            strict: true,
            schema: mapSchema,
          },
        },
      }),
    });
    if (!response.ok) return json({ code: "upstream_error" }, 502);
    const data = await response.json();
    const output = data.output
      ?.flatMap((o) => o.content ?? [])
      .filter((c) => c.type === "output_text")
      .map((c) => c.text)
      .join("");
    if (!output || data.status === "incomplete")
      return json({ code: "invalid_output" }, 502);
    const map = JSON.parse(output);
    if (!map || !Array.isArray(map.nodes) || map.nodes.length > 16)
      return json({ code: "invalid_output" }, 502);
    return json(map);
  } catch {
    return json({ code: "generation_unavailable" }, 502);
  }
}
