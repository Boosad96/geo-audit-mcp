import { createInterface } from "node:readline";
import { audit, compare, fixes } from "./audit.js";

const tools = [
  ["geo_audit", "Score a public page against twelve GEO/AEO checks", ["url"]],
  ["geo_fixes", "Preview suggested changes without writing files", ["url"]],
  [
    "geo_compare",
    "Compare scores and checks for two pages",
    ["url", "otherUrl"],
  ],
].map(([name, description, required]) => ({
  name,
  description,
  inputSchema: {
    type: "object",
    required,
    additionalProperties: false,
    properties: Object.fromEntries(
      required.map((key) => [key, { type: "string", format: "uri" }]),
    ),
  },
}));

async function respond(line) {
  let id = null;
  const send = (payload) =>
    console.log(JSON.stringify({ jsonrpc: "2.0", id, ...payload }));
  const error = (code, message) => send({ error: { code, message } });
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return error(-32700, "Parse error");
  }
  if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string")
    return error(-32600, "Invalid request");
  if (!Object.hasOwn(msg, "id")) return;
  id = msg.id;
  const { method, params } = msg;
  if (method === "initialize") {
    const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
    return send({
      result: {
        protocolVersion: versions.includes(params?.protocolVersion)
          ? params.protocolVersion
          : versions[0],
        capabilities: { tools: {} },
        serverInfo: { name: "geo-audit-mcp", version: "1.0.0" },
      },
    });
  }
  if (method === "ping") return send({ result: {} });
  if (method === "tools/list") return send({ result: { tools } });
  if (method !== "tools/call") return error(-32601, "Unknown method");
  const tool = tools.find((t) => t.name === params?.name);
  const args = params?.arguments;
  if (
    !tool ||
    !args ||
    Object.keys(args).length !== tool.inputSchema.required.length ||
    tool.inputSchema.required.some((k) => typeof args[k] !== "string")
  )
    return error(-32602, "Invalid tool or arguments");
  try {
    const first = await audit(args.url);
    const value =
      tool.name === "geo_compare"
        ? compare(first, await audit(args.otherUrl))
        : tool.name === "geo_fixes"
          ? fixes(first)
          : first;
    send({
      result: { content: [{ type: "text", text: JSON.stringify(value) }] },
    });
  } catch (err) {
    send({
      result: { isError: true, content: [{ type: "text", text: err.message }] },
    });
  }
}
for await (const line of createInterface({ input: process.stdin }))
  await respond(line);
