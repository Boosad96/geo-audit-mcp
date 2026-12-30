# GEO Audit MCP — Free AI Search Visibility Checker for ChatGPT, Perplexity, Gemini & Google AI

**Will ChatGPT, Perplexity, Gemini and Google AI cite your website — or your competitor?**

Free, open-source **generative engine optimization (GEO)** and **answer engine optimization (AEO)** audit tool. Check your site's AI-search readiness in seconds: llms.txt, AI crawler access (GPTBot, ClaudeBot, PerplexityBot, Google-Extended), JSON-LD schema, sameAs, FAQ, sitemap, Google Preferred Sources — scored 0–100 with paste-ready fixes.

> [!IMPORTANT]
> **▶ [Try the free live GEO Score tool — no install](https://geo-score.agentid-mints.workers.dev)** — enter any domain, get an instant score, shareable report and live badge.
>
> **Premium hosted monitoring is LIVE** — weekly real citation tracking in ChatGPT / Gemini / Perplexity, competitor share-of-voice, alerts, PDF reports:
> - **Starter ₹499/mo** (1 site) — [Pay with Razorpay](https://rzp.io/rzp/rTOsy5uV)
> - **Pro ₹1,499/mo** (5 sites) — [Pay with Razorpay](https://rzp.io/rzp/XOTR1MNS)
> - **Agency ₹4,999/mo (~$60)** (25 sites, white-label) — [Pay with Razorpay](https://rzp.io/rzp/q2QTNIg)
>
> UPI, cards, netbanking and international cards accepted. After payment, reply to the Razorpay receipt with your domain(s) for activation. The CLI/MCP below stays free forever (MIT). ⭐ Star if it helped your site get cited.

## Keywords
GEO audit · AEO checker · AI search visibility · llms.txt checker · ChatGPT citations · Perplexity SEO · Gemini SEO · Google AI Overviews optimization · MCP server · AI crawler robots.txt · schema audit · generative engine optimization tool · answer engine optimization tool

## Quick start

Use Node.js 22.12+ and Git. Run directly from the checkout or install the command globally from the local directory.

```sh
git clone https://github.com/Boosad96/geo-audit-mcp.git
cd geo-audit-mcp
npm test
node bin/geo.js fixture examples/page.json
node bin/geo.js audit https://example.com --json
npm install --global .
geo-audit audit https://example.com
```

The [offline example](examples/page.json) scores **50/100**. See the [full output](examples/report.txt). Append `--json` to any report command for machine-readable output.

## Scoring

Each check earns 2 points for pass, 1 for warn or 0 for fail. The score is the sum divided by 24, multiplied by 100 and rounded to the nearest integer. Four passes and two warnings earn 10 points, or 42/100.

| Check | What earns a pass |
| --- | --- |
| llms.txt | Root Markdown file with an H1, quoted summary and absolute link |
| AI crawler access | Recognized robots.txt groups with no matching path block for GPTBot, ClaudeBot, PerplexityBot or Google-Extended |
| Sitemap | Basic urlset or sitemapindex structure with an entry and absolute location |
| JSON-LD | A typed object and no JSON parse errors in JSON-LD blocks |
| sameAs | An HTTP(S) profile link on a typed object |
| Title and metadata | Title up to 65 characters and description up to 165, both present |
| Headings | One H1 and no skipped levels |
| FAQ | Visible FAQ marker plus FAQPage, Question and Answer types |
| Citable depth | At least 300 whitespace-separated words and a number or absolute link |
| Canonical and Open Graph | HTTP(S) canonical and og:title, og:description, og:url and og:image |
| Preferred Sources | Google source preference link with a site parameter |
| HTTPS | Final page URL uses HTTPS |

The score measures these signals only. It cannot predict rankings or citations. Read [coverage and limits](docs/method.md) before changing a site.

## Preview and export fixes

```sh
geo-audit fixes https://example.com
geo-audit fixes https://example.com --apply ./drafts
```

Preview prints recommendations and proposed file contents. Apply writes applicable drafts to a **new** directory under an existing parent. Existing directories are refused. No site is edited or deployed. Replace placeholders, verify profile links and match FAQ markup to visible answers. Merge robots-review.txt manually with existing rules. A dedicated crawler group can override wildcard restrictions. Preserve private paths and consider whether each crawler should have access.

## Compare two pages

```sh
geo-audit compare https://example.com https://example.org
geo-audit compare https://example.com https://example.org --json
```

The second score minus the first gives the signed delta. Each check shows its before and after status, including unchanged results.

## MCP over stdio

Replace the path with the absolute path to your checkout in the client configuration.

```json
{
  "mcpServers": {
    "geo-audit": {
      "command": "node",
      "args": ["/absolute/path/geo-audit-mcp/src/server.js"]
    }
  }
}
```

Run manually with `geo-audit serve`. The server accepts newline-delimited JSON-RPC and returns JSON as text. It exposes exactly three tools.

| Tool | Arguments | Result |
| --- | --- | --- |
| geo_audit | `{"url":"https://example.com"}` | Score and evidence |
| geo_fixes | `{"url":"https://example.com"}` | Read-only preview of actions and drafts |
| geo_compare | `{"url":"https://example.com","otherUrl":"https://example.org"}` | Scores, delta and status pairs |

[Agent skill](skills/SKILL.md) · [Premium pricing](docs/pricing.md) · [MIT license](LICENSE)

> Building your own MCP server? Free submission checklist from my 4 live servers: https://boosadabhi.gumroad.com/l/rpbygn — full $39 Launch Kit (also mine): https://boosadabhi.gumroad.com/l/mbfjrb — Landing: https://mcp-launch-kit.pages.dev/
