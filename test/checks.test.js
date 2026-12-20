import { test } from "node:test";
import assert from "node:assert/strict";
import { inspect } from "../src/checks.js";
import { compare, fixes, audit } from "../src/audit.js";
import page from "../examples/page.json" with { type: "json" };

const empty = {
  url: "http://example.com",
  html: "",
  robots: "User-agent: *\nDisallow: /",
};
const complete = {
  ...page,
  llms: "# Guides\n> Bird books\n- [Guides](https://example.com/guides)",
  html:
    page.html +
    "guide ".repeat(300) +
    '<a href="https://www.google.com/preferences/source?q=1&site=example.com">Add</a>' +
    ["title", "url", "image", "description"]
      .map((k) => '<meta content="value" property="og:' + k + '">')
      .join("") +
    '<script type="application/ld+json">' +
    JSON.stringify({
      "@graph": [
        { "@type": "Organization", sameAs: ["https://example.org"] },
        {
          "@type": "FAQPage",
          mainEntity: [
            { "@type": "Question", acceptedAnswer: { "@type": "Answer" } },
          ],
        },
      ],
    }) +
    "</script>",
};
test("all twelve checks cover both score extremes", () => {
  for (const [data, score, status] of [
    [empty, 0, "fail"],
    [complete, 100, "pass"],
  ]) {
    const result = inspect(data);
    assert.equal(new Set(result.checks.map((c) => c.id)).size, 12);
    for (const c of result.checks) {
      assert.equal(c.status, status, c.id);
      assert.ok(c.fix && c.evidence);
    }
    assert.equal(result.score, score);
  }
});
test("warnings earn half credit and differences preserve order", () => {
  const result = inspect(page);
  assert.equal(result.score, 50);
  const diff = compare(result, inspect(complete));
  assert.equal(diff.delta, 50);
  assert.equal(diff.differences.length, 12);
  assert.equal(diff.differences.find((c) => c.id === "faq").from, "warn");
});
test("specific agent replaces wildcard and longest path wins", () => {
  const robots =
    "User-agent: *\nDisallow: /\nUser-agent: GPTBot\nDisallow: /g\nAllow: /guides$";
  const c = inspect({ ...page, robots }).checks[1];
  assert.equal(c.status, "fail");
  assert.doesNotMatch(c.evidence, /GPTBot/);
  assert.match(c.evidence, /ClaudeBot/);
});
test("bad scripts, broken XML and skipped headings", () => {
  const result = inspect({
    ...page,
    sitemap: "<urlset/>",
    html:
      page.html + '<h4>Gap</h4><script type="application/ld+json">{</script>',
  });
  assert.deepEqual(
    result.checks.slice(2, 7).map((c) => c.status),
    ["fail", "fail", "fail", "pass", "warn"],
  );
});
test("drafts only address gaps", () => {
  assert.deepEqual(fixes(inspect(complete)).files, {});
  assert.deepEqual(Object.keys(fixes(inspect(empty)).files), [
    "llms.txt",
    "robots-review.txt",
    "schema.html",
  ]);
});
test("uses final origin, declared sitemap and reports failed optional fetch", async () => {
  const result = await audit("http://example.com", async (url) => {
    if (url.startsWith("http:")) return { url: page.url, text: page.html };
    if (url.endsWith("/robots.txt"))
      return {
        url,
        text: page.robots + "\nSitemap: https://example.com/map.xml",
      };
    if (url.endsWith("/map.xml")) return { url, text: page.sitemap };
    throw Error("HTTP 404");
  });
  assert.equal(result.score, 50);
  assert.match(result.checks[0].evidence, /404/);
});
