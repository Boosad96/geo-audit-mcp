import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const run = (args, input) =>
  execFileSync(process.execPath, ["bin/geo.js", ...args], {
    input,
    encoding: "utf8",
  });
test("CLI matches example in human and JSON modes", () => {
  const args = ["fixture", "examples/page.json"];
  assert.equal(run(args), readFileSync("examples/report.txt", "utf8"));
  assert.equal(JSON.parse(run([...args, "--json"])).score, 50);
});
test("stdio initialization, discovery, validation and local address refusal", () => {
  const messages = [
    { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/list" },
    {
      id: 3,
      method: "tools/call",
      params: { name: "geo_compare", arguments: {} },
    },
    {
      id: 4,
      method: "tools/call",
      params: { name: "geo_audit", arguments: { url: "http://127.0.0.1" } },
    },
  ];
  const input =
    messages.map((m) => JSON.stringify({ jsonrpc: "2.0", ...m })).join("\n") +
    "\n";
  const replies = run(["serve"], input).trim().split("\n").map(JSON.parse);
  assert.equal(replies[0].result.protocolVersion, "2025-06-18");
  assert.deepEqual(
    replies[1].result.tools.map((t) => t.name),
    ["geo_audit", "geo_fixes", "geo_compare"],
  );
  assert.equal(replies[2].error.code, -32602);
  assert.match(replies[3].result.content[0].text, /public IPv4/);
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("CLI previews, exports once and compares using simulated HTTP", (t) => {
  const root = mkdtempSync(join(tmpdir(), "geo-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "draft");
  const mock = `
    import http from 'node:http'
    import {Readable} from 'node:stream'
    http.get = (target, options, callback)=>{
      const response = Readable.from([Buffer.from('<h1>Example</h1>')])
      response.statusCode=200
      callback(response)
      return response
    }
  `;
  const cli = (...args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          "data:text/javascript," + encodeURIComponent(mock),
          "bin/geo.js",
          ...args,
          "--json",
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      ),
    );
  const url = "http://1.1.1.1/";
  const preview = cli("fixes", url);
  cli("fixes", url, "--apply", dir);
  assert.equal(
    readFileSync(join(dir, "llms.txt"), "utf8"),
    preview.files["llms.txt"],
  );
  assert.throws(() => cli("fixes", url, "--apply", dir), /EEXIST/);
  assert.equal(cli("compare", url, url + "test").delta, 0);
});
