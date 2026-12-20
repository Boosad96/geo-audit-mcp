const bots = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];

function crawlerRules(text, url) {
  const groups = [];
  let group;
  for (const line of text.split("\n")) {
    const match = line
      .split("#")[0]
      .match(/^\s*(user-agent|allow|disallow)\s*:\s*(\S+)/i);
    if (!match) continue;
    const key = match[1].toLowerCase(),
      value = match[2];
    if (key === "user-agent") {
      if (!group || group.rules.length) {
        group = { agents: [], rules: [] };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (group) group.rules.push({ key, value });
  }
  const path = url.pathname + url.search;
  const blocked = bots.filter((bot) => {
    const specific = groups.filter((g) => g.agents.includes(bot.toLowerCase()));
    const active = specific.length
      ? specific
      : groups.filter((g) => g.agents.includes("*"));
    let best = -1,
      deny = false;
    for (const { key, value } of active.flatMap((g) => g.rules)) {
      const end = value.endsWith("$");
      const pattern = end ? value.slice(0, -1) : value;
      let offset = 0;
      const parts = pattern.split("*");
      if (!path.startsWith(parts[0])) continue;
      if (
        !parts.every((part, i) => {
          const pos =
            end && i === parts.length - 1 && i
              ? path.length - part.length
              : path.indexOf(part, offset);
          if (pos < offset || !path.startsWith(part, pos)) return false;
          offset = pos + part.length;
          return true;
        }) ||
        (end && offset !== path.length)
      )
        continue;
      const length = parts.join("").length;
      if (length > best || (length === best && key === "allow")) {
        best = length;
        deny = key === "disallow";
      }
    }
    return deny;
  });
  return { blocked, known: groups.length > 0 };
}

const clean = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
function attrs(tag) {
  return Object.fromEntries(
    Array.from(
      tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g),
      ([, key, a, b, c]) => [key.toLowerCase(), (a ?? b ?? c).trim()],
    ),
  );
}

export function inspect({
  url,
  html,
  llms = "",
  robots = "",
  sitemap = "",
  sources = {},
}) {
  const page = new URL(url);
  const checks = [];
  function add(id, grade, evidence, fix) {
    checks.push({
      id,
      status: ["fail", "warn", "pass"][grade === true ? 2 : Number(grade)],
      evidence,
      fix,
    });
  }
  const heading = /^#\s+\S/m.test(llms);
  const links = llms.match(/\]\(https?:\/\/[^)]+\)/gi)?.length || 0;
  add(
    "llms",
    !llms ? 0 : heading && links && /^>\s+\S/m.test(llms) ? 2 : 1,
    "H1 " + heading + ", " + links + " Markdown links",
    "Publish /llms.txt with a heading, quoted summary and key links.",
  );
  const { blocked, known } = crawlerRules(robots, page);
  add(
    "robots",
    blocked.length ? 0 : known ? 2 : 1,
    blocked.length
      ? "Blocked for path: " + blocked.join(", ")
      : known
        ? "No blocks for " + bots.join(", ")
        : "No crawler groups found",
    "Review path restrictions and allow public content for intended crawlers.",
  );
  const root = sitemap.match(
    /^\s*(?:<\?xml[^>]*>\s*)?<(urlset|sitemapindex)\b[^>]*>([\s\S]*)<\/\1>\s*$/i,
  );
  const valid =
    root &&
    /<loc>\s*https?:\/\/[^<\s]+\s*<\/loc>/i.test(root[2]) &&
    (root[1].toLowerCase() === "urlset"
      ? /<url\b[^>]*>[\s\S]+<\/url>/i
      : /<sitemap\b[^>]*>[\s\S]+<\/sitemap>/i
    ).test(root[2]);
  add(
    "sitemap",
    !!valid,
    valid
      ? root[1] + " with absolute location"
      : "Missing or invalid sitemap structure",
    "Serve a sitemap with absolute URLs at /sitemap.xml or declare it in robots.txt.",
  );
  for (const check of checks)
    if (sources[check.id]) check.evidence += " (" + sources[check.id] + ")";

  const nodes = [];
  let errors = 0;
  html = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_, tag, body) => {
      if (attrs(tag).type?.toLowerCase() === "application/ld+json") {
        try {
          JSON.parse(body, (_, value) => {
            if (value && typeof value === "object" && value["@type"])
              nodes.push(value);
            return value;
          });
        } catch {
          errors++;
        }
      }
      return "";
    })
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  const types = nodes.flatMap((n) => n["@type"]);
  add(
    "jsonld",
    !nodes.length ? 0 : errors ? 1 : 2,
    nodes.length + " typed objects, " + errors + " invalid scripts",
    "Add valid Schema.org JSON-LD describing the page.",
  );
  const same = nodes
    .flatMap((n) => n.sameAs || [])
    .filter((x) => typeof x === "string" && /^https?:\/\//i.test(x));
  add(
    "sameAs",
    !!same.length,
    same.length + " entity links",
    "Link verified profiles via sameAs on the entity.",
  );
  const tags = (name) =>
    (html.match(new RegExp("<" + name + "\\b[^>]*>", "gi")) || []).map(attrs);
  const metas = tags("meta");
  const meta = (key) =>
    metas.find((m) => (m.name || m.property)?.toLowerCase() === key)?.content ||
    "";
  const title = clean(
    html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "",
  );
  const desc = meta("description");
  add(
    "metadata",
    !title || !desc ? 0 : title.length > 65 || desc.length > 165 ? 1 : 2,
    "Title " + title.length + ", description " + desc.length + " characters",
    "Write a concise title and unique meta description.",
  );
  const levels = Array.from(
    html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi),
  )
    .filter((m) => clean(m[2]))
    .map((m) => +m[1]);
  const count = levels.filter((n) => n === 1).length;
  add(
    "headings",
    !count
      ? 0
      : count !== 1 || levels.some((n, i) => n > (levels[i - 1] || 0) + 1)
        ? 1
        : 2,
    count + " H1, outline " + levels.slice(0, 20).join("-"),
    "Use one H1 and nest subheadings without skipping levels.",
  );
  const body = clean(html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, ""));
  const faq = /\bFAQs?\b|frequently asked questions/i.test(body);
  const schema =
    types.includes("FAQPage") &&
    types.includes("Question") &&
    types.includes("Answer");
  add(
    "faq",
    Number(faq) + Number(schema),
    "Visible FAQ marker " + faq + ", FAQ schema " + schema,
    "Publish useful questions and answers with matching FAQPage markup.",
  );
  const words = body.match(/\S+/g)?.length || 0;
  const facts =
    /\b\d+|<a\b[^>]*href=["']https?:/i.test(body) ||
    /<a\b[^>]*href=["']https?:/i.test(html);
  add(
    "depth",
    words < 100 ? 0 : words >= 300 && facts ? 2 : 1,
    words + " words, number or source link " + facts,
    "Add specific claims, primary sources and supporting detail.",
  );
  const canonical = tags("link").find(
    (t) => t.rel?.toLowerCase() === "canonical",
  )?.href;
  const ok =
    !!canonical &&
    URL.canParse(canonical, url) &&
    /^https?:$/.test(new URL(canonical, url).protocol);
  const missing = ["og:title", "og:description", "og:url", "og:image"].filter(
    (k) => !meta(k),
  );
  add(
    "sharing",
    Number(ok) + Number(!missing.length),
    "Canonical " +
      (ok ? canonical : "missing/invalid") +
      ", missing " +
      (missing.join(", ") || "none"),
    "Set a canonical URL and og:title, og:description, og:url and og:image.",
  );
  const badge = tags("a").some((a) =>
    /^https:\/\/(?:www\.)?google\.com\/preferences\/source\?.*site=./i.test(
      a.href,
    ),
  );
  add(
    "preferred",
    badge,
    badge ? "Google source preference link found" : "No source preference link",
    "If eligible, add a Google Preferred Sources badge linking to your source.",
  );
  add(
    "https",
    page.protocol === "https:",
    page.protocol,
    "Serve over HTTPS and redirect HTTP requests.",
  );
  const points = checks.reduce(
    (sum, c) => sum + { pass: 2, warn: 1, fail: 0 }[c.status],
    0,
  );
  return {
    url,
    score: Math.round((100 * points) / (2 * checks.length)),
    checks,
  };
}
