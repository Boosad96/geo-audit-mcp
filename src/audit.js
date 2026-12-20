import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { inspect } from "./checks.js";

function publicIP(ip) {
  const [a, b, c] = ip.split(".").map(Number);
  return !(
    [0, 10, 127].includes(a) ||
    a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && [18, 19, 51].includes(b)) ||
    (a === 203 && b === 0 && c === 113)
  );
}

async function download(url, redirects = 4) {
  const target = new URL(url);
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password ||
    target.port
  )
    throw Error("Use an HTTP(S) URL without credentials or custom ports");
  const { address } = await lookup(target.hostname, { family: 4 });
  if (!publicIP(address)) throw Error("Expected a public IPv4 address");
  const client = target.protocol === "https:" ? https : http;
  const res = await new Promise((resolve, reject) => {
    client
      .get(
        target,
        {
          agent: false,
          family: 4,
          lookup: (_, opts, cb) => cb(null, address, 4),
          signal: AbortSignal.timeout(10000),
          headers: { "User-Agent": "geo-audit-mcp/1.0" },
        },
        resolve,
      )
      .on("error", reject);
  });
  if (res.statusCode !== 200) {
    res.destroy();
    if (
      redirects &&
      [301, 302, 303, 307, 308].includes(res.statusCode) &&
      res.headers.location
    )
      return download(new URL(res.headers.location, target), redirects - 1);
    throw Error("HTTP " + res.statusCode);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of res) {
    size += chunk.length;
    if (size > 2_000_000) throw Error("Response exceeds 2 MB");
    chunks.push(chunk);
  }
  return { url: target.href, text: Buffer.concat(chunks).toString() };
}

export async function audit(input, get = download) {
  const { url, text: html } = await get(input);
  const sources = {};
  async function optional(id, path) {
    try {
      const result = await get(new URL(path, url).href);
      sources[id] = result.url;
      return result.text;
    } catch (err) {
      sources[id] = path + " " + err.message;
      return "";
    }
  }
  const [robots, llms] = await Promise.all([
    optional("robots", "/robots.txt"),
    optional("llms", "/llms.txt"),
  ]);
  const declared = robots.match(/^\s*sitemap:\s*(https?:\/\/\S+)/im)?.[1];
  const path =
    declared &&
    URL.canParse(declared) &&
    new URL(declared).origin === new URL(url).origin
      ? declared
      : "/sitemap.xml";
  const sitemap = await optional("sitemap", path);
  return inspect({ url, html, robots, llms, sitemap, sources });
}

export function fixes(report) {
  const { url, checks } = report;
  const page = new URL(url);
  const actions = checks.filter((c) => c.status !== "pass");
  const files = {};
  const needs = (id) => actions.some((c) => c.id === id);
  if (needs("llms"))
    files["llms.txt"] =
      "# " +
      page.hostname +
      "\n\n> Replace with an accurate site summary.\n\n## Pages\n- [Page](" +
      page.href +
      ")\n";
  if (needs("robots"))
    files["robots-review.txt"] =
      "# Example only. Merge existing restrictions before enabling.\n" +
      ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]
        .map((agent) => "User-agent: " + agent + "\nAllow: /\n")
        .join("\n");
  const graph = [];
  if (needs("jsonld") || needs("sameAs"))
    graph.push({
      "@type": "Organization",
      url: page.origin,
      name: "Replace with organization name",
      sameAs: ["https://example.invalid/profile"],
    });
  if (needs("faq"))
    graph.push({
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Replace with visible question",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Replace with visible answer",
          },
        },
      ],
    });
  if (graph.length)
    files["schema.html"] =
      '<script type="application/ld+json">\n' +
      JSON.stringify(
        { "@context": "https://schema.org", "@graph": graph },
        null,
        2,
      ).replaceAll("<", "\\u003c") +
      "\n</script>\n";
  return { url, actions, files };
}

export function compare(a, b) {
  return {
    before: a.url,
    after: b.url,
    scores: [a.score, b.score],
    delta: b.score - a.score,
    differences: a.checks.map(({ id, status }) => ({
      id,
      from: status,
      to: b.checks.find((c) => c.id === id).status,
    })),
  };
}

export function format(result) {
  if (result.differences)
    return [
      result.before + " → " + result.after,
      "Score " +
        result.scores.join(" → ") +
        " (" +
        (result.delta >= 0 ? "+" : "") +
        result.delta +
        ")",
      ...result.differences.map((c) => c.id + " " + c.from + " → " + c.to),
    ].join("\n");
  if (result.files)
    return [
      result.url + " • Review drafts before publishing",
      ...result.actions.map((c) => c.id + " — " + c.fix),
      ...Object.entries(result.files).map(
        ([name, text]) => "\n--- " + name + "\n" + text,
      ),
    ].join("\n");
  return [
    result.url + " • " + result.score + "/100",
    ...result.checks.map(
      (c) =>
        c.status.toUpperCase() +
        " " +
        c.id +
        " — " +
        c.evidence +
        "\n  " +
        c.fix,
    ),
  ].join("\n");
}
